
const Satisfaction = require('../models/Satisfaction');

// Preparar paginação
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

// Preparar ordenação
const obterOrdenacao = (query) => {
    const camposPermitidos = {
        avaliacaoGeral: 'avaliacaoGeral',
        clarezaInformacao: 'clarezaInformacao',
        data: 'createdAt'
    };

    const campo = camposPermitidos[query.ordenarPor] || 'createdAt';
    const ordem = query.ordem === 'asc' ? 1 : -1;

    return {
        [campo]: ordem
    };
};

// Registar avaliação do visitante
const criarAvaliacao = async (req, res, next) => {
    try {
        const {
            avaliacaoGeral,
            clarezaInformacao,
            comentario
        } = req.body;

        if (
            !Number.isInteger(avaliacaoGeral) ||
            avaliacaoGeral < 1 ||
            avaliacaoGeral > 5 ||
            !Number.isInteger(clarezaInformacao) ||
            clarezaInformacao < 1 ||
            clarezaInformacao > 5
        ) {
            return res.status(400).json({
                mensagem: 'As avaliações devem ser números inteiros entre 1 e 5.'
            });
        }

        if (
            comentario !== undefined &&
            (
                typeof comentario !== 'string' ||
                comentario.length > 1000
            )
        ) {
            return res.status(400).json({
                mensagem: 'O comentário é inválido ou demasiado longo.'
            });
        }

        const existente = await Satisfaction.findOne({
            sessaoVisitante: req.sessaoVisitante.id
        });

        if (existente) {
            return res.status(409).json({
                mensagem: 'Esta sessão já tem uma avaliação registada.'
            });
        }

        const avaliacao = await Satisfaction.create({
            sessaoVisitante: req.sessaoVisitante.id,
            avaliacaoGeral,
            clarezaInformacao,
            comentario: comentario || ''
        });

        return res.status(201).json({
            mensagem: 'Avaliação registada com sucesso!',
            avaliacao
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                mensagem: 'Esta sessão já tem uma avaliação registada.'
            });
        }

        next(error);
    }
};

// Consultar avaliação da sessão atual
const consultarMinhaAvaliacao = async (req, res, next) => {
    try {
        const avaliacao = await Satisfaction.findOne({
            sessaoVisitante: req.sessaoVisitante.id
        });

        if (!avaliacao) {
            return res.status(404).json({
                mensagem: 'Ainda não existe uma avaliação nesta visita.'
            });
        }

        return res.status(200).json(avaliacao);

    } catch (error) {
        next(error);
    }
};

// Listar avaliações no Backoffice
const listarAvaliacoes = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const filtro = {};

        // Filtrar pela avaliação geral
        if (req.query.avaliacaoGeral !== undefined) {
            const valor = Number(req.query.avaliacaoGeral);

            if (
                !Number.isInteger(valor) ||
                valor < 1 ||
                valor > 5
            ) {
                return res.status(400).json({
                    mensagem: 'Filtro de avaliação inválido.'
                });
            }

            filtro.avaliacaoGeral = valor;
        }

        // Filtrar pela clareza da informação
        if (req.query.clarezaInformacao !== undefined) {
            const valor = Number(req.query.clarezaInformacao);

            if (
                !Number.isInteger(valor) ||
                valor < 1 ||
                valor > 5
            ) {
                return res.status(400).json({
                    mensagem: 'Filtro de clareza inválido.'
                });
            }

            filtro.clarezaInformacao = valor;
        }

        // Pesquisar nos comentários
        if (req.query.pesquisa) {
            filtro.comentario = {
                $regex: escaparRegex(req.query.pesquisa.trim()),
                $options: 'i'
            };
        }

        // Filtrar por intervalo de datas
        if (req.query.dataInicio || req.query.dataFim) {
            const inicio = req.query.dataInicio
                ? new Date(req.query.dataInicio)
                : null;

            const fim = req.query.dataFim
                ? new Date(req.query.dataFim)
                : null;

            if (inicio && Number.isNaN(inicio.getTime())) {
                return res.status(400).json({
                    mensagem: 'Data inicial inválida.'
                });
            }

            if (fim && Number.isNaN(fim.getTime())) {
                return res.status(400).json({
                    mensagem: 'Data final inválida.'
                });
            }

            if (inicio) {
                inicio.setHours(0, 0, 0, 0);
            }

            if (fim) {
                fim.setHours(23, 59, 59, 999);
            }

            if (inicio && fim && inicio > fim) {
                return res.status(400).json({
                    mensagem: 'A data inicial não pode ser posterior à data final.'
                });
            }

            filtro.createdAt = {};

            if (inicio) {
                filtro.createdAt.$gte = inicio;
            }

            if (fim) {
                filtro.createdAt.$lte = fim;
            }
        }

        const [avaliacoes, total] = await Promise.all([
            Satisfaction.find(filtro)
                .sort(obterOrdenacao(req.query))
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Satisfaction.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: avaliacoes.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            avaliacoes
        });

    } catch (error) {
        next(error);
    }
};

// Consultar indicadores de satisfação
const consultarIndicadores = async (req, res, next) => {
    try {
        const resultado = await Satisfaction.aggregate([
            {
                $group: {
                    _id: null,
                    totalAvaliacoes: {
                        $sum: 1
                    },
                    mediaGeral: {
                        $avg: '$avaliacaoGeral'
                    },
                    mediaClareza: {
                        $avg: '$clarezaInformacao'
                    }
                }
            },
            {
                $project: {
                    _id: 0,
                    totalAvaliacoes: 1,
                    mediaGeral: {
                        $round: ['$mediaGeral', 2]
                    },
                    mediaClareza: {
                        $round: ['$mediaClareza', 2]
                    }
                }
            }
        ]);

        return res.status(200).json(
            resultado[0] || {
                totalAvaliacoes: 0,
                mediaGeral: 0,
                mediaClareza: 0
            }
        );

    } catch (error) {
        next(error);
    }
};

module.exports = {
    criarAvaliacao,
    consultarMinhaAvaliacao,
    listarAvaliacoes,
    consultarIndicadores
};
