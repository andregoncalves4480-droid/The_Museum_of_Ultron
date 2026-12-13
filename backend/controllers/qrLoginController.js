
const QRLogin = require('../models/QRLogin');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
// Gerar QR Code para iniciar sessão noutro dispositivo
const gerarQRLogin = async (req, res) => {
    try {
        // Gerar código aleatório
        const qrToken = crypto.randomBytes(32).toString('hex');

        // Criar hash do código
        const tokenHash = crypto
            .createHash('sha256')
            .update(qrToken)
            .digest('hex');

        // Definir validade de 2 minutos
        const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

        // Guardar na base de dados
        await QRLogin.create({
            tokenHash,
            utilizador: req.utilizador.id,
            expiresAt
        });

        // Devolver o código original ao frontend
        res.status(201).json({
            mensagem: 'QR Code gerado com sucesso!',
            qrToken,
            expiresAt
        });

    } catch (error) {
        console.error('Erro ao gerar QR Code:', error);

        res.status(500).json({
            mensagem: 'Erro ao gerar QR Code.'
        });
    }
};
// Validar QR Code e iniciar sessão noutro dispositivo
const validarQRLogin = async (req, res) => {
    try {
        const { qrToken } = req.body;

        if (!qrToken) {
            return res.status(400).json({
                mensagem: 'Código QR em falta.'
            });
        }

        // Criar hash do código recebido
        const tokenHash = crypto
            .createHash('sha256')
            .update(qrToken)
            .digest('hex');

        // Validar e marcar o código como utilizado
        const qrLogin = await QRLogin.findOneAndUpdate(
            {
                tokenHash,
                utilizado: false,
                expiresAt: { $gt: new Date() }
            },
            {
                $set: { utilizado: true }
            },
            {
                new: true
            }
        );

        if (!qrLogin) {
            return res.status(401).json({
                mensagem: 'QR Code inválido, expirado ou já utilizado.'
            });
        }

        // Procurar o utilizador associado
        const utilizador = await User.findById(qrLogin.utilizador)
            .populate('role');

        if (!utilizador || utilizador.estado !== 'ativo') {
            return res.status(403).json({
                mensagem: 'A conta não está disponível.'
            });
        }

        // Criar JWT para o novo dispositivo
        const token = jwt.sign(
            {
                id: utilizador._id,
                role: utilizador.role.nome
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        res.status(200).json({
            mensagem: 'Sessão iniciada com sucesso!',
            token,
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                email: utilizador.email,
                role: utilizador.role.nome
            }
        });

    } catch (error) {
        console.error('Erro ao validar QR Code:', error);

        res.status(500).json({
            mensagem: 'Erro ao validar QR Code.'
        });
    }
};
module.exports = { gerarQRLogin, validarQRLogin };
