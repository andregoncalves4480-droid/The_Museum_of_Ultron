
const mongoose = require('mongoose');

const PointVisit = require('../models/PointVisit');
const RouteCompletion = require('../models/RouteCompletion');
const PointOfInterest = require('../models/PointOfInterest');
const Percurso = require('../models/Percurso');
const Challenge = require('../models/Challenge');
const ChallengeAttempt = require('../models/ChallengeAttempt');

// Atribuir distinções aos percursos concluídos
const atribuirDistincoes = async (sessaoId) => {
    const percursos = await Percurso.find({
        estadoPublicacao: 'publicado'
    });

    const novasDistincoes = [];

    for (const percurso of percursos) {
        const pontosPercurso = percurso.pontosInteresse.map(
            ponto => ponto.toString()
        );

        if (pontosPercurso.length === 0) {
            continue;
        }

        // Verificar se todos os pontos foram visitados
        const visitas = await PointVisit.find({
            sessaoVisitante: sessaoId,
            pontoInteresse: { $in: pontosPercurso }
        });

        const pontosVisitados = new Set(
            visitas.map(visita => visita.pontoInteresse.toString())
        );

        const todosVisitados = pontosPercurso.every(
            id => pontosVisitados.has(id)
        );

        if (!todosVisitados) {
            continue;
        }

        // Procurar desafios publicados nos pontos do percurso
        const desafios = await Challenge.find({
            pontoInteresse: { $in: pontosPercurso },
            estadoPublicacao: 'publicado'
        }).select('_id');

        const desafiosIds = desafios.map(desafio => desafio._id);

        // Verificar se todos os desafios foram respondidos
        const respostas = await ChallengeAttempt.find({
            sessaoVisitante: sessaoId,
            desafio: { $in: desafiosIds }
        }).select('desafio');

        const desafiosRespondidos = new Set(
            respostas.map(resposta => resposta.desafio.toString())
        );

        const todosRespondidos = desafiosIds.every(
            id => desafiosRespondidos.has(id.toString())
        );

        if (!todosRespondidos) {
            continue;
        }

        // Verificar se a distinção já existe
        const distincaoExistente = await RouteCompletion.findOne({
            sessaoVisitante: sessaoId,
            percurso: percurso._id
        });

        if (distincaoExistente) {
            continue;
        }

        // Calcular pontuação obtida nos desafios
        const pontuacao = await ChallengeAttempt.aggregate([
            {
                $match: {
                    sessaoVisitante: new mongoose.Types.ObjectId(sessaoId),
                    desafio: { $in: desafiosIds }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: '$pontosObtidos' }
                }
            }
        ]);

        try {
            const distincao = await RouteCompletion.create({
                sessaoVisitante: sessaoId,
                percurso: percurso._id,
                pontosObtidos: pontuacao[0]?.total || 0
            });

            novasDistincoes.push({
                percurso: percurso.nome,
                distincao
            });

        } catch (error) {
            // Evitar duplicação em pedidos simultâneos
            if (error.code !== 11000) {
                throw error;
            }
        }
    }

    return novasDistincoes;
};

// Marcar ponto de interesse como visitado
const marcarPontoVisitado = async (req, res, next) => {
    try {
        const { pontoId } = req.params;
        const sessaoId = req.sessaoVisitante.id;

        if (!mongoose.Types.ObjectId.isValid(pontoId)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        const ponto = await PointOfInterest.findOne({
            _id: pontoId,
            estadoPublicacao: 'publicado'
        });

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado ou não publicado.'
            });
        }

        try {
            await PointVisit.create({
                sessaoVisitante: sessaoId,
                pontoInteresse: pontoId
            });
        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({
                    mensagem: 'Este ponto já foi marcado como visitado.'
                });
            }

            throw error;
        }

        // Verificar se algum percurso ficou concluído
        const novasDistincoes = await atribuirDistincoes(sessaoId);

        return res.status(201).json({
            mensagem: 'Ponto de interesse marcado como visitado!',
            novasDistincoes
        });

    } catch (error) {
        next(error);
    }
};

// Verificar conclusão dos percursos
const verificarConclusaoPercursos = async (req, res, next) => {
    try {
        const novasDistincoes = await atribuirDistincoes(
            req.sessaoVisitante.id
        );

        return res.status(200).json({
            mensagem: 'Verificação de percursos concluída.',
            novasDistincoes
        });

    } catch (error) {
        next(error);
    }
};

// Consultar progresso da visita
const consultarProgresso = async (req, res, next) => {
    try {
        const sessaoId = req.sessaoVisitante.id;

        const visitas = await PointVisit.find({ sessaoVisitante: sessaoId })
            .populate('pontoInteresse', 'titulo categoria')
            .sort({ dataVisita: 1 });

        const pontuacao = await ChallengeAttempt.aggregate([
            {
                $match: {
                    sessaoVisitante: new mongoose.Types.ObjectId(sessaoId)
                }
            },
            {
                $group: {
                    _id: null,
                    pontos: { $sum: '$pontosObtidos' },
                    desafiosRespondidos: { $sum: 1 },
                    respostasCorretas: {
                        $sum: { $cond: ['$correta', 1, 0] }
                    }
                }
            }
        ]);

        const distincoes = await RouteCompletion.find({
            sessaoVisitante: sessaoId
        }).populate('percurso', 'nome descricao duracaoEstimada');

        return res.json({
            pontosInteresseVisitados: visitas.length,
            visitas,
            pontos: pontuacao[0]?.pontos || 0,
            desafiosRespondidos: pontuacao[0]?.desafiosRespondidos || 0,
            respostasCorretas: pontuacao[0]?.respostasCorretas || 0,
            percursosConcluidos: distincoes.length,
            distincoes
        });

    } catch (error) {
        next(error);
    }
};

// Consultar distinções obtidas
const consultarDistincoes = async (req, res, next) => {
    try {
        const distincoes = await RouteCompletion.find({
            sessaoVisitante: req.sessaoVisitante.id
        })
            .populate('percurso', 'nome descricao')
            .sort({ dataConclusao: -1 });

        return res.json({
            quantidade: distincoes.length,
            distincoes
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    marcarPontoVisitado,
    consultarProgresso,
    consultarDistincoes,
    verificarConclusaoPercursos,
    atribuirDistincoes
};
