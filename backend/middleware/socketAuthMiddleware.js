const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const VisitorSession = require('../models/VisitorSession');

const PERFIS_COM_ACESSO_AO_CHAT = ['administrador', 'gestor', 'utilizador'];

const socketAuthMiddleware = async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (typeof token !== 'string' || !token) {
            return next(new Error('Token em falta.'));
        }

        let dadosToken;
        try {
            dadosToken = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            if (!['JsonWebTokenError', 'TokenExpiredError'].includes(error.name)) {
                throw error;
            }
        }

        if (dadosToken) {
            const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
            const tokenRevogado = await RevokedToken.findOne({ tokenHash });
            if (tokenRevogado) {
                return next(new Error('Sessão terminada. Inicia sessão novamente.'));
            }

            const utilizador = await User.findById(dadosToken.id).populate('role');
            if (!utilizador) return next(new Error('Utilizador não encontrado.'));
            if (utilizador.estado !== 'ativo') {
                return next(new Error('A tua conta não está ativa.'));
            }
            if (!utilizador.role || !PERFIS_COM_ACESSO_AO_CHAT.includes(utilizador.role.nome)) {
                return next(new Error('Não tens permissões para usar o chat.'));
            }

            socket.data.identidade = {
                tipo: 'colaborador',
                id: utilizador._id.toString(),
                nome: utilizador.nome,
                role: utilizador.role.nome,
            };
            socket.data.utilizador = socket.data.identidade;
            return next();
        }

        // Tokens de visitante são aleatórios, não JWTs; só o hash fica na base de dados.
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const sessao = await VisitorSession.findOneAndUpdate(
            {
                tokenHash,
                ativa: true,
                expiresAt: { $gt: new Date() },
            },
            { $set: { ultimaAtividade: new Date() } },
            { new: true },
        );

        if (!sessao) return next(new Error('Sessão de visitante inválida ou expirada.'));

        socket.data.identidade = {
            tipo: 'visitante',
            sessaoId: sessao._id.toString(),
        };
        return next();
    } catch (error) {
        console.error('Erro na autenticação Socket.IO:', error);
        return next(new Error('Erro ao verificar autenticação.'));
    }
};

module.exports = socketAuthMiddleware;
