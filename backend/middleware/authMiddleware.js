
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const crypto = require('crypto');

const verificarToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        // Verificar se existe um token
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                mensagem: 'Acesso não autorizado. Token em falta.'
            });
        }

        // Extrair e validar o token
        const token = authHeader.split(' ')[1];
        const dadosToken = jwt.verify(
            token,
            process.env.JWT_SECRET
        );
        // Criar hash do token para procurar na lista de revogados
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Verificar se o token foi revogado
        const tokenRevogado = await RevokedToken.findOne({
            tokenHash
        });

        if (tokenRevogado) {
            return res.status(401).json({
                mensagem: 'Sessão terminada. Inicia sessão novamente.'
            });
        }
        // Procurar o utilizador na base de dados
        const utilizador = await User.findById(dadosToken.id)
            .populate('role');

        if (!utilizador) {
            return res.status(401).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        // Verificar se a conta continua ativa
        if (utilizador.estado !== 'ativo') {
            return res.status(403).json({
                mensagem: 'A tua conta não está ativa.'
            });
        }

        // Verificar se existe um perfil associado
        if (!utilizador.role) {
            return res.status(403).json({
                mensagem: 'A conta não tem um perfil associado.'
            });
        }

        // Disponibilizar os dados nas próximas rotas
        req.utilizador = {
            id: utilizador._id,
            nome: utilizador.nome,
            email: utilizador.email,
            role: utilizador.role.nome
        };

        next();

    } catch (error) {
        if (error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError') {
            return res.status(401).json({
                mensagem: 'Token inválido ou expirado.'
            });
        }

        console.error('Erro na autenticação:', error);

        return res.status(500).json({
            mensagem: 'Erro ao verificar autenticação.'
        });
    }
};

module.exports = verificarToken;
