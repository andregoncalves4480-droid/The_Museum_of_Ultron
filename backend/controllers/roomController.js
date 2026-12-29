
const mongoose = require('mongoose');
const Room = require('../models/Room');
const PointOfInterest = require('../models/PointOfInterest');
const uploads = require('../middleware/uploads');
const fs = require('fs');
const path = require('path');
const deleteImageFile = require('../utils/deleteImageFile');

const eliminarImagemSala = (caminho) => {
    deleteImageFile(caminho);
    if (!caminho || !caminho.startsWith('images/rooms/')) return;
    const ficheiro = path.join(__dirname, '..', caminho);
    if (fs.existsSync(ficheiro)) fs.unlinkSync(ficheiro);
};

// Obter paginação
const obterPaginacao = (query) => {
    const pagina = Number.parseInt(query.pagina, 10) || 1;
    const limite = Number.parseInt(query.limite, 10) || 10;

    if (
        !Number.isInteger(pagina) ||
        !Number.isInteger(limite) ||
        pagina < 1 ||
        limite < 1 ||
        limite > 100
    ) {
        return null;
    }

    return {
        pagina,
        limite,
        salto: (pagina - 1) * limite
    };
};

// Escapar caracteres especiais da pesquisa
const escaparRegex = (texto) => {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Obter ordenação
const obterOrdenacao = (query) => {
    const camposPermitidos = {
        nome: 'nome',
        piso: 'piso',
        data: 'createdAt'
    };

    const campo = camposPermitidos[query.ordenarPor] || 'createdAt';
    const direcao = query.ordem === 'asc' ? 1 : -1;

    return { [campo]: direcao };
};

// Criar sala
const criarSala = async (req, res, next) => {
    try {
        const { nome, descricao, piso } = req.body;

        if (typeof nome !== 'string' || !nome.trim()) {
            return res.status(400).json({
                mensagem: 'O nome da sala é obrigatório.'
            });
        }

        if (
            piso !== undefined &&
            (!Number.isInteger(Number(piso)))
        ) {
            return res.status(400).json({
                mensagem: 'O piso deve ser um número inteiro.'
            });
        }

        const imagem = req.body.base64image ? await uploads(req, 'rooms') : null;
        const novaSala = await Room.create({
            nome: nome.trim(),
            descricao: descricao || '',
            piso: piso === undefined ? 0 : Number(piso),
            imagem,
            criadoPor: req.utilizador.id
        });

        return res.status(201).json({
            mensagem: 'Sala criada com sucesso!',
            sala: novaSala
        });

    } catch (error) {
        next(error);
    }
};

// Listar salas
const listarSalas = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {};

        // Utilizadores consultam salas publicadas e os próprios rascunhos.
        if (req.utilizador.role === 'utilizador') {
            if (req.query.estado && !['publicado', 'rascunho'].includes(req.query.estado)) {
                return res.status(403).json({
                    mensagem: 'Estado de publicação inválido para esta conta.'
                });
            }
            if (req.query.estado === 'rascunho') {
                filtro.estadoPublicacao = 'rascunho';
                filtro.criadoPor = req.utilizador.id;
            } else if (req.query.estado === 'publicado') {
                filtro.estadoPublicacao = 'publicado';
            } else {
                filtro.$or = [
                    { estadoPublicacao: 'publicado' },
                    { estadoPublicacao: 'rascunho', criadoPor: req.utilizador.id }
                ];
            }
        } else if (req.query.estado) {
            if (!['rascunho', 'publicado'].includes(req.query.estado)) {
                return res.status(400).json({
                    mensagem: 'Estado de publicação inválido.'
                });
            }

            filtro.estadoPublicacao = req.query.estado;
        }

        // Pesquisar por nome
        if (req.query.pesquisa) {
            filtro.nome = {
                $regex: escaparRegex(req.query.pesquisa),
                $options: 'i'
            };
        }

        const ordenacao = obterOrdenacao(req.query);

        const [salas, total] = await Promise.all([
            Room.find(filtro)
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Room.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: salas.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                estado: req.query.estado || null,
                pesquisa: req.query.pesquisa || null,
                ordenarPor: req.query.ordenarPor || 'data',
                ordem: req.query.ordem || 'desc'
            },
            salas
        });

    } catch (error) {
        next(error);
    }
};

// Editar sala
const editarSala = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { nome, descricao, piso } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                mensagem: 'Identificador de sala inválido.'
            });
        }

        const sala = await Room.findById(id);

        if (!sala) {
            return res.status(404).json({
                mensagem: 'Sala não encontrada.'
            });
        }

        if (
            req.utilizador.role === 'utilizador' &&
            (sala.criadoPor?.toString() !== req.utilizador.id.toString() || sala.estadoPublicacao !== 'rascunho')
        ) {
            return res.status(403).json({
                mensagem: 'Só podes editar as tuas próprias salas em rascunho.'
            });
        }

        let imagemAntiga = null;

        if (nome !== undefined) {
            if (typeof nome !== 'string' || !nome.trim()) {
                return res.status(400).json({
                    mensagem: 'O nome da sala não pode estar vazio.'
                });
            }

            sala.nome = nome.trim();
        }

        if (descricao !== undefined) {
            if (typeof descricao !== 'string') {
                return res.status(400).json({
                    mensagem: 'A descrição da sala é inválida.'
                });
            }

            sala.descricao = descricao.trim();
        }

        if (piso !== undefined) {
            if (!Number.isInteger(Number(piso))) {
                return res.status(400).json({
                    mensagem: 'O piso deve ser um número inteiro.'
                });
            }

            sala.piso = Number(piso);
        }

        if (req.body.base64image) {
            imagemAntiga = sala.imagem;
            sala.imagem = await uploads(req, 'rooms');
        } else if (req.body.imagem !== undefined) {
            imagemAntiga = sala.imagem;
            sala.imagem = req.body.imagem || null;
        }

        await sala.save();
        if (imagemAntiga && imagemAntiga !== sala.imagem) eliminarImagemSala(imagemAntiga);

        return res.status(200).json({
            mensagem: 'Sala atualizada com sucesso!',
            sala
        });

    } catch (error) {
        next(error);
    }
};

// Alterar estado de publicação
const alterarPublicacao = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { estadoPublicacao } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                mensagem: 'Identificador de sala inválido.'
            });
        }

        if (!['rascunho', 'publicado'].includes(estadoPublicacao)) {
            return res.status(400).json({
                mensagem: 'Estado de publicação inválido.'
            });
        }

        const sala = await Room.findById(id);

        if (!sala) {
            return res.status(404).json({
                mensagem: 'Sala não encontrada.'
            });
        }

        sala.estadoPublicacao = estadoPublicacao;

        await sala.save();

        return res.status(200).json({
            mensagem: 'Estado de publicação alterado com sucesso!',
            sala
        });

    } catch (error) {
        next(error);
    }
};

// Eliminar sala
const eliminarSala = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                mensagem: 'Identificador de sala inválido.'
            });
        }

        const sala = await Room.findById(id);

        if (!sala) {
            return res.status(404).json({
                mensagem: 'Sala não encontrada.'
            });
        }

        // Verificar se existem pontos de interesse associados
        const quantidadePontos = await PointOfInterest.countDocuments({
            sala: id
        });

        if (quantidadePontos > 0) {
            return res.status(409).json({
                mensagem: 'Não é possível eliminar esta sala porque existem pontos de interesse associados.',
                quantidadePontos
            });
        }

        eliminarImagemSala(sala.imagem);
        await sala.deleteOne();

        return res.status(200).json({
            mensagem: 'Sala eliminada com sucesso!'
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    criarSala,
    listarSalas,
    editarSala,
    alterarPublicacao,
    eliminarSala
};
