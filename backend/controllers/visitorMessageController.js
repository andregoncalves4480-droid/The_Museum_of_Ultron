
const mongoose = require('mongoose');

const VisitorMessage = require('../models/VisitorMessage');
const VisitorSession = require('../models/VisitorSession');

const emitirMensagemEmTempoReal = (req, sessaoId, mensagem) => {
    const io = req.app?.get('io');
    if (!io) return;

    const mensagemPublica = {
        _id: mensagem._id.toString(),
        remetente: mensagem.remetente,
        mensagem: mensagem.mensagem,
        createdAt: mensagem.createdAt
    };
    const evento = {
        sessaoId: sessaoId.toString(),
        mensagem: mensagemPublica
    };

    io.to('backoffice').emit('chat:message', evento);
    if (mensagem.remetente === 'museu') {
        io.to(`visitante:${sessaoId}`).emit('chat:message', evento);
    }
};

// Validar e preparar paginação
const obterPaginacao = (query) => {
    const pagina = query.pagina === undefined ? 1 : Number(query.pagina);
    const limite = query.limite === undefined ? 10 : Number(query.limite);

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

// Preparar filtros das mensagens
const obterFiltroMensagens = (query) => {
    const filtro = {};

    if (query.remetente) {
        if (!['visitante', 'museu'].includes(query.remetente)) {
            return null;
        }

        filtro.remetente = query.remetente;
    }

    if (query.lida !== undefined) {
        if (!['true', 'false'].includes(query.lida)) {
            return null;
        }

        filtro.lida = query.lida === 'true';
    }

    if (query.pesquisa) {
        filtro.mensagem = {
            $regex: escaparRegex(query.pesquisa.trim()),
            $options: 'i'
        };
    }

    if (query.dataDe !== undefined || query.dataAte !== undefined) {
        filtro.createdAt = {};

        if (query.dataDe !== undefined) {
            const dataDe = new Date(query.dataDe);

            if (Number.isNaN(dataDe.getTime())) {
                return null;
            }

            filtro.createdAt.$gte = dataDe;
        }

        if (query.dataAte !== undefined) {
            const dataAte = new Date(query.dataAte);

            if (Number.isNaN(dataAte.getTime())) {
                return null;
            }

            filtro.createdAt.$lte = dataAte;
        }

        if (
            filtro.createdAt.$gte &&
            filtro.createdAt.$lte &&
            filtro.createdAt.$gte > filtro.createdAt.$lte
        ) {
            return null;
        }
    }

    return filtro;
};

// Obter ordenação das mensagens
const obterOrdenacaoMensagens = (query, ordemPadrao = 'asc') => {
    const ordem = query.ordem === 'desc' ? -1 : 1;

    return {
        createdAt: query.ordem ? ordem : ordemPadrao === 'desc' ? -1 : 1
    };
};

// Visitante envia mensagem
const enviarMensagemVisitante = async (req, res, next) => {
    try {
        const { mensagem } = req.body;

        if (
            typeof mensagem !== 'string' ||
            !mensagem.trim() ||
            mensagem.length > 2000
        ) {
            return res.status(400).json({
                mensagem: 'A mensagem é inválida.'
            });
        }

        const novaMensagem = await VisitorMessage.create({
            sessaoVisitante: req.sessaoVisitante.id,
            remetente: 'visitante',
            mensagem: mensagem.trim()
        });
        emitirMensagemEmTempoReal(req, req.sessaoVisitante.id, novaMensagem);

        return res.status(201).json({
            mensagem: 'Mensagem enviada com sucesso!',
            dados: novaMensagem
        });

    } catch (error) {
        next(error);
    }
};

// Visitante consulta a conversa
const consultarMensagensVisitante = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const filtro = {
            sessaoVisitante: req.sessaoVisitante.id
        };

        const filtrosMensagens = obterFiltroMensagens(req.query);

        if (!filtrosMensagens) {
            return res.status(400).json({
                mensagem: 'Os filtros das mensagens são inválidos.'
            });
        }

        Object.assign(filtro, filtrosMensagens);

        const [mensagens, total] = await Promise.all([
            VisitorMessage.find(filtro)
                .sort(obterOrdenacaoMensagens(req.query))
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            VisitorMessage.countDocuments(filtro)
        ]);

        return res.json({
            quantidade: mensagens.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            mensagens
        });

    } catch (error) {
        next(error);
    }
};

// Backoffice consulta conversas
const listarConversas = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const filtro = obterFiltroMensagens(req.query);

        if (!filtro) {
            return res.status(400).json({
                mensagem: 'Os filtros das conversas são inválidos.'
            });
        }

        const ordem = req.query.ordem === 'asc' ? 1 : -1;

        const pipeline = [
            {
                $match: filtro
            },
            {
                $sort: {
                    createdAt: 1
                }
            },
            {
                $group: {
                    _id: '$sessaoVisitante',
                    totalMensagens: {
                        $sum: 1
                    },
                    mensagensNaoLidas: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$remetente', 'visitante'] },
                                        { $eq: ['$lida', false] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    },
                    ultimaMensagem: {
                        $last: '$mensagem'
                    },
                    remetenteUltimaMensagem: {
                        $last: '$remetente'
                    },
                    dataUltimaMensagem: {
                        $last: '$createdAt'
                    }
                }
            },
            {
                $sort: {
                    dataUltimaMensagem: ordem
                }
            },
            {
                $facet: {
                    resultados: [
                        { $skip: paginacao.salto },
                        { $limit: paginacao.limite }
                    ],
                    total: [
                        { $count: 'quantidade' }
                    ]
                }
            }
        ];

        const resultado = await VisitorMessage.aggregate(pipeline);

        const conversas = resultado[0]?.resultados || [];
        const total = resultado[0]?.total[0]?.quantidade || 0;

        return res.json({
            quantidade: conversas.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            conversas
        });

    } catch (error) {
        next(error);
    }
};

// Backoffice consulta mensagens de uma visita
const consultarConversa = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.sessaoId)) {
            return res.status(400).json({
                mensagem: 'Identificador da sessão inválido.'
            });
        }

        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const sessao = await VisitorSession.findById(req.params.sessaoId);

        if (!sessao) {
            return res.status(404).json({
                mensagem: 'Sessão de visitante não encontrada.'
            });
        }

        const filtro = {
            sessaoVisitante: req.params.sessaoId
        };

        const filtrosMensagens = obterFiltroMensagens(req.query);

        if (!filtrosMensagens) {
            return res.status(400).json({
                mensagem: 'Os filtros das mensagens são inválidos.'
            });
        }

        Object.assign(filtro, filtrosMensagens);

        const [mensagens, total] = await Promise.all([
            VisitorMessage.find(filtro)
                .sort(obterOrdenacaoMensagens(req.query))
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            VisitorMessage.countDocuments(filtro)
        ]);

        return res.json({
            quantidade: mensagens.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            mensagens
        });

    } catch (error) {
        next(error);
    }
};

// Backoffice responde ao visitante
const responderVisitante = async (req, res, next) => {
    try {
        const { mensagem } = req.body;
        const { sessaoId } = req.params;

        if (
            typeof mensagem !== 'string' ||
            !mensagem.trim() ||
            mensagem.length > 2000
        ) {
            return res.status(400).json({
                mensagem: 'A mensagem é inválida.'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(sessaoId)) {
            return res.status(400).json({
                mensagem: 'Identificador da sessão inválido.'
            });
        }

        const sessao = await VisitorSession.findById(sessaoId);

        if (!sessao) {
            return res.status(404).json({
                mensagem: 'Sessão de visitante não encontrada.'
            });
        }

        const novaMensagem = await VisitorMessage.create({
            sessaoVisitante: sessaoId,
            remetente: 'museu',
            mensagem: mensagem.trim()
        });
        emitirMensagemEmTempoReal(req, sessaoId, novaMensagem);

        return res.status(201).json({
            mensagem: 'Resposta enviada com sucesso!',
            dados: novaMensagem
        });

    } catch (error) {
        next(error);
    }
};

// Marcar mensagens do visitante como lidas
const marcarMensagensLidas = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.sessaoId)) {
            return res.status(400).json({
                mensagem: 'Identificador da sessão inválido.'
            });
        }

        const resultado = await VisitorMessage.updateMany(
            {
                sessaoVisitante: req.params.sessaoId,
                remetente: 'visitante',
                lida: false
            },
            {
                $set: { lida: true }
            }
        );

        return res.json({
            mensagem: 'Mensagens atualizadas.',
            modificadas: resultado.modifiedCount
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    enviarMensagemVisitante,
    consultarMensagensVisitante,
    listarConversas,
    consultarConversa,
    responderVisitante,
    marcarMensagensLidas
};
