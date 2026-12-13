
const QRPointOfInterest = require('../models/QRPointOfInterest');
const PointOfInterest = require('../models/PointOfInterest');
const crypto = require('crypto');

const criarHashToken = (token) => crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

// Consultar o QR persistente de um ponto para o voltar a mostrar ou imprimir.
const consultarQRPointOfInterest = async (req, res) => {
    try {
        const qr = await QRPointOfInterest.findOne({ ponto: req.params.id });
        if (!qr?.token) {
            return res.status(404).json({ mensagem: 'Este ponto ainda não tem um QR Code.' });
        }
        return res.status(200).json({ qrToken: qr.token });
    } catch (error) {
        console.error('Erro ao consultar QR Code:', error);
        return res.status(500).json({ mensagem: 'Erro ao consultar QR Code.' });
    }
};

// Gerar ou renovar o QR Code de um ponto de interesse
const gerarQRPointOfInterest = async (req, res) => {
    try {
        const { id } = req.params;

        const ponto = await PointOfInterest.findById(id);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        const qrAtual = await QRPointOfInterest.findOne({ ponto: ponto._id });
        if (qrAtual?.token && !req.forceRegenerate) {
            return res.status(200).json({
                mensagem: 'QR Code existente carregado.',
                qrToken: qrAtual.token,
                ponto: { id: ponto._id, titulo: ponto.titulo }
            });
        }

        // Gerar um token aleatório
        const qrToken = crypto.randomBytes(32).toString('hex');

        // Guardar o token para o backoffice voltar a mostrar o mesmo QR e o hash para consulta pública.
        const tokenHash = criarHashToken(qrToken);

        // Criar ou atualizar o QR associado ao ponto
        await QRPointOfInterest.findOneAndUpdate(
            { ponto: ponto._id },
            {
                $set: { token: qrToken, tokenHash }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        res.status(qrAtual ? 200 : 201).json({
            mensagem: req.forceRegenerate ? 'QR Code alterado com sucesso!' : 'QR Code gerado com sucesso!',
            qrToken,
            ponto: {
                id: ponto._id,
                titulo: ponto.titulo
            }
        });

    } catch (error) {
        console.error('Erro ao gerar QR Code:', error);

        res.status(500).json({
            mensagem: 'Erro ao gerar QR Code.'
        });
    }
};

const renovarQRPointOfInterest = (req, res) => {
    req.forceRegenerate = true;
    return gerarQRPointOfInterest(req, res);
};

// Consultar um ponto de interesse através do QR Code
const consultarPontoQRPointOfInterest = async (req, res) => {
    try {
        const { token } = req.params;

        if (!token) {
            return res.status(400).json({
                mensagem: 'Token QR em falta.'
            });
        }

        // Criar hash do token recebido
        const tokenHash = criarHashToken(token);

        // Procurar o QR Code e respetivo ponto
        const qrPointOfInterest = await QRPointOfInterest.findOne({
            tokenHash
        }).populate('ponto');

        if (!qrPointOfInterest || !qrPointOfInterest.ponto) {
            return res.status(404).json({
                mensagem: 'QR Code inválido ou ponto não encontrado.'
            });
        }

        const ponto = qrPointOfInterest.ponto;

        // Apenas disponibilizar pontos publicados
        if (ponto.estadoPublicacao !== 'publicado') {
            return res.status(403).json({
                mensagem: 'Este ponto de interesse ainda não está disponível.'
            });
        }

        res.status(200).json({
            mensagem: 'Ponto de interesse encontrado!',
            ponto
        });

    } catch (error) {
        console.error('Erro ao consultar QR Code:', error);

        res.status(500).json({
            mensagem: 'Erro ao consultar o QR Code.'
        });
    }
};

module.exports = {
    consultarQRPointOfInterest,
    gerarQRPointOfInterest,
    renovarQRPointOfInterest,
    consultarPontoQRPointOfInterest
};
