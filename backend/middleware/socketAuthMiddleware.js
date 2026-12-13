
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');

const socketAuthMiddleware = async (socket, next) => {
    try {
        // Obter o token enviado pelo cliente
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error('Token em falta.'));
        }

        // Validar o JWT
        const dadosToken = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Criar hash do token
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Verificar se o token foi revogado
        const tokenRevogado = await RevokedToken.findOne({
            tokenHash
        });

        if (tokenRevogado) {
            return next(new Error('Sessão terminada. Inicia sessão novamente.'));
        }

        // Procurar o utilizador
        const utilizador = await User.findById(dadosToken.id)
            .populate('role');

        if (!utilizador) {
            return next(new Error('Utilizador não encontrado.'));
        }

        // Verificar se a conta está ativa
        if (utilizador.estado !== 'ativo') {
            return next(new Error('A tua conta não está ativa.'));
        }

        if (!utilizador.role) {
            return next(new Error('A conta não tem um perfil associado.'));
        }

        // Permitir apenas administrador e gestor
        const perfil = utilizador.role.nome;

        if (!['administrador', 'gestor'].includes(perfil)) {
            return next(new Error('Não tens permissões para receber estas notificações.'));
        }

        // Guardar os dados autenticados no socket
        socket.data.utilizador = {
            id: utilizador._id.toString(),
            nome: utilizador.nome,
            email: utilizador.email,
            role: perfil
        };

        next();

    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return next(new Error('Token inválido ou expirado.'));
        }

        console.error('Erro na autenticação Socket.IO:', error);

        next(new Error('Erro ao verificar autenticação.'));
    }
};

module.exports = socketAuthMiddleware;
