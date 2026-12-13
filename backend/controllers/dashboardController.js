
const mongoose = require('mongoose');

const VisitorSession = require('../models/VisitorSession');
const RouteCompletion = require('../models/RouteCompletion');
const Satisfaction = require('../models/Satisfaction');
const Order = require('../models/Order');
const PointVisit = require('../models/PointVisit');
const ChallengeAttempt = require('../models/ChallengeAttempt');

// Estados que representam encomendas efetivamente pagas
const ESTADOS_PAGOS = [
    'pago',
    'em_preparacao',
    'pronto',
    'concluido'
];

// Validar e preparar o intervalo de datas
const obterIntervalo = (query, ultimos30Dias = false) => {
    const { dataInicio, dataFim } = query;

    let inicio = null;
    let fim = null;

    if (dataInicio) {
        inicio = new Date(dataInicio);

        if (Number.isNaN(inicio.getTime())) {
            throw new Error('Data de início inválida.');
        }

        inicio.setUTCHours(0, 0, 0, 0);
    }

    if (dataFim) {
        fim = new Date(dataFim);

        if (Number.isNaN(fim.getTime())) {
            throw new Error('Data de fim inválida.');
        }

        fim.setUTCHours(23, 59, 59, 999);
    }

    if (inicio && fim && inicio > fim) {
        throw new Error(
            'A data de início não pode ser posterior à data de fim.'
        );
    }

    if (ultimos30Dias && !inicio && !fim) {
        fim = new Date();
        inicio = new Date();

        inicio.setUTCDate(inicio.getUTCDate() - 29);
        inicio.setUTCHours(0, 0, 0, 0);
        fim.setUTCHours(23, 59, 59, 999);
    }

    const filtro = {};

    if (inicio || fim) {
        filtro.$gte = inicio || new Date(0);

        if (fim) {
            filtro.$lte = fim;
        }
    }

    return {
        inicio,
        fim,
        filtro: Object.keys(filtro).length ? filtro : null
    };
};

// Consultar resumo geral do Dashboard
const obterResumo = async (req, res) => {
    try {
        const { filtro } = obterIntervalo(req.query);

        const filtroVisitas = filtro
            ? { dataInicio: filtro }
            : {};

        const filtroPercursos = filtro
            ? { dataConclusao: filtro }
            : {};

        const filtroEncomendas = filtro
            ? { createdAt: filtro }
            : {};

        const filtroSatisfacao = filtro
            ? { createdAt: filtro }
            : {};

        const filtroEncomendasPagas = {
            ...filtroEncomendas,
            estado: { $in: ESTADOS_PAGOS }
        };

        const [
            totalVisitas,
            totalPercursosConcluidos,
            totalEncomendas,
            encomendasPagas,
            faturacao,
            avaliacao
        ] = await Promise.all([
            VisitorSession.countDocuments(filtroVisitas),

            RouteCompletion.countDocuments(filtroPercursos),

            Order.countDocuments(filtroEncomendas),

            Order.countDocuments(filtroEncomendasPagas),

            Order.aggregate([
                {
                    $match: filtroEncomendasPagas
                },
                {
                    $group: {
                        _id: null,
                        total: { $sum: '$total' }
                    }
                }
            ]),

            Satisfaction.aggregate([
                {
                    $match: filtroSatisfacao
                },
                {
                    $group: {
                        _id: null,
                        mediaGeral: { $avg: '$avaliacaoGeral' },
                        mediaClareza: { $avg: '$clarezaInformacao' },
                        totalAvaliacoes: { $sum: 1 }
                    }
                }
            ])
        ]);

        res.status(200).json({
            visitas: totalVisitas,
            percursosConcluidos: totalPercursosConcluidos,

            encomendas: {
                total: totalEncomendas,
                pagas: encomendasPagas,
                faturacao: Number((faturacao[0]?.total || 0).toFixed(2))
            },

            satisfacao: {
                total: avaliacao[0]?.totalAvaliacoes || 0,
                mediaGeral: Number(
                    (avaliacao[0]?.mediaGeral || 0).toFixed(2)
                ),
                mediaClareza: Number(
                    (avaliacao[0]?.mediaClareza || 0).toFixed(2)
                )
            }
        });

    } catch (error) {
        res.status(400).json({
            mensagem: error.message
        });
    }
};

// Criar a chave de agrupamento de cada data
const obterChaveData = (data, agrupamento) => {
    const ano = data.getUTCFullYear();
    const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
    const dia = String(data.getUTCDate()).padStart(2, '0');

    if (agrupamento === 'mes') {
        return `${ano}-${mes}`;
    }

    if (agrupamento === 'semana') {
        const segunda = new Date(
            Date.UTC(ano, data.getUTCMonth(), data.getUTCDate())
        );

        const diaSemana = segunda.getUTCDay() || 7;

        segunda.setUTCDate(
            segunda.getUTCDate() - diaSemana + 1
        );

        return segunda.toISOString().slice(0, 10);
    }

    return `${ano}-${mes}-${dia}`;
};

// Consultar evolução das estatísticas
const obterEvolucao = async (req, res) => {
    try {
        const agrupamento = req.query.agrupamento || 'dia';

        if (!['dia', 'semana', 'mes'].includes(agrupamento)) {
            return res.status(400).json({
                mensagem: 'Agrupamento inválido. Utilize dia, semana ou mes.'
            });
        }

        const { filtro } = obterIntervalo(req.query, true);

        const filtroVisitas = {
            dataInicio: filtro
        };

        const filtroPercursos = {
            dataConclusao: filtro
        };

        const filtroEncomendas = {
            createdAt: filtro
        };

        const [visitas, percursos, encomendas] = await Promise.all([
            VisitorSession.find(filtroVisitas)
                .select('dataInicio'),

            RouteCompletion.find(filtroPercursos)
                .select('dataConclusao'),

            Order.find(filtroEncomendas)
                .select('createdAt')
        ]);

        const resultados = {};

        const adicionarRegisto = (data, tipo) => {
            const chave = obterChaveData(data, agrupamento);

            if (!resultados[chave]) {
                resultados[chave] = {
                    periodo: chave,
                    visitas: 0,
                    percursosConcluidos: 0,
                    encomendas: 0
                };
            }

            resultados[chave][tipo]++;
        };

        visitas.forEach(item => {
            adicionarRegisto(item.dataInicio, 'visitas');
        });

        percursos.forEach(item => {
            adicionarRegisto(
                item.dataConclusao,
                'percursosConcluidos'
            );
        });

        encomendas.forEach(item => {
            adicionarRegisto(item.createdAt, 'encomendas');
        });

        const evolucao = Object.values(resultados).sort(
            (a, b) => a.periodo.localeCompare(b.periodo)
        );

        res.status(200).json({
            agrupamento,
            evolucao
        });

    } catch (error) {
        res.status(400).json({
            mensagem: error.message
        });
    }
};

// Consultar o resumo da atividade de um visitante
const obterResumoVisitante = async (req, res) => {
    try {
        const { sessaoId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(sessaoId)) {
            return res.status(400).json({
                mensagem: 'Identificador de sessão inválido.'
            });
        }

        const sessao = await VisitorSession.findById(sessaoId)
            .select('-tokenHash');

        if (!sessao) {
            return res.status(404).json({
                mensagem: 'Sessão de visitante não encontrada.'
            });
        }

        const [
            pontosVisitados,
            respostas,
            percursosConcluidos,
            encomendas,
            satisfacao
        ] = await Promise.all([
            PointVisit.find({
                sessaoVisitante: sessaoId
            }),

            ChallengeAttempt.find({
                sessaoVisitante: sessaoId
            }),

            RouteCompletion.find({
                sessaoVisitante: sessaoId
            }).populate('percurso', 'nome'),

            Order.find({
                sessaoVisitante: sessaoId
            }),

            Satisfaction.findOne({
                sessaoVisitante: sessaoId
            })
        ]);

        const pontosObtidos = respostas.reduce(
            (total, resposta) => total + resposta.pontosObtidos,
            0
        );

        const encomendasPagas = encomendas.filter(
            item => ESTADOS_PAGOS.includes(item.estado)
        );

        const totalPago = encomendasPagas.reduce(
            (total, item) => total + item.total,
            0
        );

        res.status(200).json({
            sessao: {
                id: sessao._id,
                dataInicio: sessao.dataInicio,
                ultimaAtividade: sessao.ultimaAtividade,
                ativa: sessao.ativa
            },

            progresso: {
                pontosVisitados: pontosVisitados.length,
                desafiosRespondidos: respostas.length,
                respostasCorretas: respostas.filter(
                    item => item.correta
                ).length,
                pontosObtidos,
                percursosConcluidos
            },

            encomendas: {
                total: encomendas.length,
                pagas: encomendasPagas.length,
                totalPago: Number(totalPago.toFixed(2))
            },

            satisfacao
        });

    } catch (error) {
        res.status(500).json({
            mensagem: error.message
        });
    }
};

module.exports = {
    obterResumo,
    obterEvolucao,
    obterResumoVisitante
};
