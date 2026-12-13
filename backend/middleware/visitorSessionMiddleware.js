const VisitorSession = require('../models/VisitorSession');
const crypto = require('crypto');

const verificarSessaoVisitante = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        // Verificar se existe um token
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                mensagem: 'Sessão de visitante não encontrada.'
            });
        }

        // Extrair token
        const token = authHeader.split(' ')[1];

        // Criar hash do token
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Procurar sessão válida
        const sessao = await VisitorSession.findOneAndUpdate(
            {
                tokenHash,
                ativa: true,
                expiresAt: { $gt: new Date() }
            },
            {
                $set: {
                    ultimaAtividade: new Date()
                }
            },
            {
                new: true
            }
        );

        if (!sessao) {
            return res.status(401).json({
                mensagem: 'Sessão inválida ou expirada.'
            });
        }

        // Disponibilizar sessão nas próximas rotas
        req.sessaoVisitante = {
            id: sessao._id,
            dataInicio: sessao.dataInicio
        };

        next();

    } catch (error) {
        console.error('Erro ao verificar sessão de visitante:', error);

        return res.status(500).json({
            mensagem: 'Erro ao verificar sessão.'
        });
    }
};

module.exports = verificarSessaoVisitante;