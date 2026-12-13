const VisitorSession = require('../models/VisitorSession');
const crypto = require('crypto');

// Iniciar uma visita ao museu
const iniciarVisita = async (req, res) => {
    try {
        // Gerar token aleatório
        const visitorToken = crypto.randomBytes(32).toString('hex');

        // Criar hash do token
        const tokenHash = crypto
            .createHash('sha256')
            .update(visitorToken)
            .digest('hex');

        // Definir validade de 24 horas
        const expiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        // Criar sessão na base de dados
        const sessao = await VisitorSession.create({
            tokenHash,
            expiresAt
        });

        res.status(201).json({
            mensagem: 'Visita iniciada com sucesso!',
            visitorToken,
            sessao: {
                id: sessao._id,
                dataInicio: sessao.dataInicio,
                expiresAt: sessao.expiresAt
            }
        });

    } catch (error) {
        console.error('Erro ao iniciar visita:', error);

        res.status(500).json({
            mensagem: 'Erro ao iniciar visita.'
        });
    }
};
// Terminar visita ao museu
const terminarVisita = async (req, res) => {
    try {
        const sessao = await VisitorSession.findByIdAndUpdate(
            req.sessaoVisitante.id,
            {
                $set: {
                    ativa: false
                }
            },
            {
                new: true
            }
        );

        if (!sessao) {
            return res.status(404).json({
                mensagem: 'Sessão não encontrada.'
            });
        }

        res.status(200).json({
            mensagem: 'Visita terminada com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao terminar visita:', error);

        res.status(500).json({
            mensagem: 'Erro ao terminar visita.'
        });
    }
};
module.exports = {
    iniciarVisita,
    terminarVisita
};