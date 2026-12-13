
const MuseumConfig = require('../models/MuseumConfig');
const uploads = require('../middleware/uploads');
const fs = require('fs');
const path = require('path');
const deleteImageAsset = require('../utils/deleteImageAsset');

const CAMPOS_CONFIGURACAO = [
    'nome',
    'descricao',
    'morada',
    'telefone',
    'email',
    'website',
    'horario',
    'precoEntrada',
    'imagem'
];

// Consultar configuração do museu
const consultarConfiguracao = async (req, res) => {
    try {
        const configuracao = await MuseumConfig.findOne();

        if (!configuracao) {
            return res.status(404).json({
                mensagem: 'Configuração do museu não encontrada.'
            });
        }

        return res.status(200).json({
            mensagem: 'Configuração consultada com sucesso!',
            configuracao
        });

    } catch (error) {
        console.error('Erro ao consultar configuração:', error);

        return res.status(500).json({
            mensagem: 'Erro ao consultar configuração do museu.'
        });
    }
};

// Atualizar configuração do museu
const atualizarConfiguracao = async (req, res, next) => {
    try {
        const dadosRecebidos = req.body;

        if (
            !dadosRecebidos ||
            typeof dadosRecebidos !== 'object' ||
            Array.isArray(dadosRecebidos)
        ) {
            return res.status(400).json({
                mensagem: 'Os dados enviados são inválidos.'
            });
        }

        const dados = {};
        const configuracaoExistente = await MuseumConfig.findOne();

        CAMPOS_CONFIGURACAO.forEach(campo => {
            if (dadosRecebidos[campo] !== undefined) {
                dados[campo] = dadosRecebidos[campo];
            }
        });

        if (Object.keys(dados).length === 0 && !dadosRecebidos.base64image) {
            return res.status(400).json({
                mensagem: 'Não foram enviados campos válidos para atualizar.'
            });
        }

        if (
            dados.nome !== undefined &&
            (
                typeof dados.nome !== 'string' ||
                !dados.nome.trim()
            )
        ) {
            return res.status(400).json({
                mensagem: 'O nome do museu é obrigatório.'
            });
        }

        if (dados.nome !== undefined) {
            dados.nome = dados.nome.trim();
        }

        if (
            dados.precoEntrada !== undefined &&
            (
                typeof dados.precoEntrada !== 'number' ||
                !Number.isFinite(dados.precoEntrada) ||
                dados.precoEntrada < 0
            )
        ) {
            return res.status(400).json({
                mensagem: 'O preço de entrada deve ser um número igual ou superior a zero.'
            });
        }

        if (
            dados.email !== undefined &&
            dados.email !== '' &&
            (
                typeof dados.email !== 'string' ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email.trim())
            )
        ) {
            return res.status(400).json({
                mensagem: 'O email indicado é inválido.'
            });
        }

        if (
            !configuracaoExistente &&
            !dados.nome
        ) {
            return res.status(400).json({
                mensagem: 'O nome do museu é obrigatório para criar a configuração.'
            });
        }

        if (dadosRecebidos.base64image) {
            const caminhoImagem = await uploads(req, 'museum');

            if (!caminhoImagem) {
                return res.status(500).json({
                    mensagem: 'Não foi possível guardar a imagem do museu.'
                });
            }

            dados.imagem = caminhoImagem;
        }

        const configuracao = await MuseumConfig.findOneAndUpdate(
            {},
            { $set: dados },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        if (
            dados.imagem &&
            configuracaoExistente?.imagem !== dados.imagem &&
            configuracaoExistente?.imagem?.startsWith('images/museum/')
        ) {
            const caminhoAntigo = path.join(
                __dirname,
                '..',
                configuracaoExistente.imagem
            );

            if (fs.existsSync(caminhoAntigo)) {
                fs.unlinkSync(caminhoAntigo);
            }
        }
        if (dados.imagem && configuracaoExistente?.imagem !== dados.imagem) {
            deleteImageAsset(configuracaoExistente?.imagem);
        }

        return res.status(200).json({
            mensagem: 'Configuração atualizada com sucesso!',
            configuracao
        });

    } catch (error) {
        console.error('Erro ao atualizar configuração:', error);

        return res.status(500).json({
            mensagem: 'Erro ao atualizar configuração do museu.'
        });
    }
};

module.exports = {
    consultarConfiguracao,
    atualizarConfiguracao
};
