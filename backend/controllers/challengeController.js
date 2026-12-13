
const mongoose = require('mongoose');

const Challenge = require('../models/Challenge');
const ChallengeAttempt = require('../models/ChallengeAttempt');
const PointOfInterest = require('../models/PointOfInterest');
const { atribuirDistincoes } = require('./visitorProgressController');

// Preparar paginação
const obterPaginacao = (query) => {
    const pagina = Number.parseInt(query.pagina, 10) || 1;
    const limite = Number.parseInt(query.limite, 10) || 10;

    if (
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

// Proteger pesquisas com expressões regulares
const escaparRegex = (texto) => {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Preparar ordenação
const obterOrdenacao = (query) => {
    const campo = query.ordenarPor || 'data';
    const direcao = query.ordem === 'asc' ? 1 : -1;

    const camposPermitidos = {
        pergunta: 'pergunta',
        pontos: 'pontos',
        data: 'createdAt'
    };

    return {
        [camposPermitidos[campo] || 'createdAt']: direcao
    };
};

// Validar identificadores MongoDB
const idValido = (id) => mongoose.Types.ObjectId.isValid(id);

// Criar desafio
const criarDesafio = async (req, res, next) => {
    try {
        const {
            pergunta,
            opcoes,
            respostaCorreta,
            pontos,
            pontoInteresse
        } = req.body;

        if (
            typeof pergunta !== 'string' ||
            !pergunta.trim() ||
            !Array.isArray(opcoes) ||
            opcoes.length < 2 ||
            opcoes.length > 4 ||
            !Number.isInteger(respostaCorreta) ||
            !Number.isInteger(pontos) ||
            pontos < 1 ||
            !pontoInteresse
        ) {
            return res.status(400).json({
                mensagem: 'Dados do desafio inválidos.'
            });
        }

        if (
            opcoes.some(
                opcao => typeof opcao !== 'string' || !opcao.trim()
            ) ||
            respostaCorreta < 0 ||
            respostaCorreta >= opcoes.length
        ) {
            return res.status(400).json({
                mensagem: 'Verifica as opções e a resposta correta.'
            });
        }

        if (!idValido(pontoInteresse)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        const ponto = await PointOfInterest.findById(pontoInteresse);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        const desafio = await Challenge.create({
            pergunta: pergunta.trim(),
            opcoes: opcoes.map(opcao => opcao.trim()),
            respostaCorreta,
            pontos,
            pontoInteresse,
            criadoPor: req.utilizador.id
        });

        return res.status(201).json({
            mensagem: 'Desafio criado com sucesso!',
            desafio
        });

    } catch (error) {
        next(error);
    }
};

// Listar desafios do backoffice
const listarDesafios = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const filtro = {};

        // Os utilizadores só consultam os seus próprios desafios
        if (req.utilizador.role === 'utilizador') {
            filtro.criadoPor = req.utilizador.id;
        }

        // Filtrar por estado de publicação
        if (req.query.estado) {
            if (!['rascunho', 'publicado'].includes(req.query.estado)) {
                return res.status(400).json({
                    mensagem: 'Estado de publicação inválido.'
                });
            }

            filtro.estadoPublicacao = req.query.estado;
        }

        // Pesquisar pela pergunta
        if (req.query.pesquisa) {
            const pesquisa = escaparRegex(req.query.pesquisa.trim());

            filtro.pergunta = {
                $regex: pesquisa,
                $options: 'i'
            };
        }

        // Filtrar por ponto de interesse
        if (req.query.pontoInteresse) {
            if (!idValido(req.query.pontoInteresse)) {
                return res.status(400).json({
                    mensagem: 'Identificador do ponto de interesse inválido.'
                });
            }

            filtro.pontoInteresse = req.query.pontoInteresse;
        }

        // Filtrar por pontuação mínima
        if (req.query.pontosMin !== undefined) {
            const pontosMin = Number(req.query.pontosMin);

            if (!Number.isInteger(pontosMin) || pontosMin < 1) {
                return res.status(400).json({
                    mensagem: 'Pontuação mínima inválida.'
                });
            }

            filtro.pontos = {
                ...filtro.pontos,
                $gte: pontosMin
            };
        }

        // Filtrar por pontuação máxima
        if (req.query.pontosMax !== undefined) {
            const pontosMax = Number(req.query.pontosMax);

            if (!Number.isInteger(pontosMax) || pontosMax < 1) {
                return res.status(400).json({
                    mensagem: 'Pontuação máxima inválida.'
                });
            }

            filtro.pontos = {
                ...filtro.pontos,
                $lte: pontosMax
            };
        }

        if (
            filtro.pontos?.$gte !== undefined &&
            filtro.pontos?.$lte !== undefined &&
            filtro.pontos.$gte > filtro.pontos.$lte
        ) {
            return res.status(400).json({
                mensagem: 'A pontuação mínima não pode ser superior à máxima.'
            });
        }

        const [desafios, total] = await Promise.all([
            Challenge.find(filtro)
                .populate('pontoInteresse', 'titulo')
                .populate('criadoPor', 'nome')
                .sort(obterOrdenacao(req.query))
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Challenge.countDocuments(filtro)
        ]);

        return res.json({
            quantidade: desafios.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            desafios
        });

    } catch (error) {
        next(error);
    }
};

// Listar desafios publicados (público)
const listarDesafiosPublicados = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const filtro = {
            estadoPublicacao: 'publicado'
        };

        // Filtrar por ponto de interesse
        if (req.query.pontoInteresse) {
            if (!idValido(req.query.pontoInteresse)) {
                return res.status(400).json({
                    mensagem: 'Identificador do ponto de interesse inválido.'
                });
            }

            filtro.pontoInteresse = req.query.pontoInteresse;
        }

        // Pesquisar pela pergunta
        if (req.query.pesquisa) {
            const pesquisa = escaparRegex(req.query.pesquisa.trim());

            filtro.pergunta = {
                $regex: pesquisa,
                $options: 'i'
            };
        }

        // Filtrar por pontuação
        if (req.query.pontosMin !== undefined) {
            const pontosMin = Number(req.query.pontosMin);

            if (!Number.isInteger(pontosMin) || pontosMin < 1) {
                return res.status(400).json({
                    mensagem: 'Pontuação mínima inválida.'
                });
            }

            filtro.pontos = {
                ...filtro.pontos,
                $gte: pontosMin
            };
        }

        if (req.query.pontosMax !== undefined) {
            const pontosMax = Number(req.query.pontosMax);

            if (!Number.isInteger(pontosMax) || pontosMax < 1) {
                return res.status(400).json({
                    mensagem: 'Pontuação máxima inválida.'
                });
            }

            filtro.pontos = {
                ...filtro.pontos,
                $lte: pontosMax
            };
        }

        if (
            filtro.pontos?.$gte !== undefined &&
            filtro.pontos?.$lte !== undefined &&
            filtro.pontos.$gte > filtro.pontos.$lte
        ) {
            return res.status(400).json({
                mensagem: 'A pontuação mínima não pode ser superior à máxima.'
            });
        }

        const [desafios, total] = await Promise.all([
            Challenge.find(filtro)
                .populate({
                    path: 'pontoInteresse',
                    select: 'titulo estadoPublicacao',
                    match: {
                        estadoPublicacao: 'publicado'
                    }
                })
                .select('-respostaCorreta')
                .sort(obterOrdenacao(req.query))
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Challenge.countDocuments(filtro)
        ]);

        // Remover desafios cujo ponto de interesse não está publicado
        const resultados = desafios.filter(
            desafio => desafio.pontoInteresse
        );

        return res.json({
            quantidade: resultados.length,
            total: resultados.length === desafios.length
                ? total
                : undefined,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: resultados.length === desafios.length
                ? Math.ceil(total / paginacao.limite)
                : undefined,
            desafios: resultados
        });

    } catch (error) {
        next(error);
    }
};

// Editar desafio
const editarDesafio = async (req, res, next) => {
    try {
        if (!idValido(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador do desafio inválido.'
            });
        }

        const desafio = await Challenge.findById(req.params.id);

        if (!desafio) {
            return res.status(404).json({
                mensagem: 'Desafio não encontrado.'
            });
        }

        if (
            req.utilizador.role === 'utilizador' &&
            (
                desafio.criadoPor.toString() !== req.utilizador.id ||
                desafio.estadoPublicacao !== 'rascunho'
            )
        ) {
            return res.status(403).json({
                mensagem: 'Só podes editar os teus próprios rascunhos.'
            });
        }

        const {
            pergunta,
            opcoes,
            respostaCorreta,
            pontos,
            pontoInteresse
        } = req.body;

        if (pergunta !== undefined) {
            if (
                typeof pergunta !== 'string' ||
                !pergunta.trim()
            ) {
                return res.status(400).json({
                    mensagem: 'A pergunta não pode estar vazia.'
                });
            }

            desafio.pergunta = pergunta.trim();
        }

        if (opcoes !== undefined) {
            if (
                !Array.isArray(opcoes) ||
                opcoes.length < 2 ||
                opcoes.length > 4 ||
                opcoes.some(
                    opcao => typeof opcao !== 'string' || !opcao.trim()
                )
            ) {
                return res.status(400).json({
                    mensagem: 'O desafio deve ter entre 2 e 4 opções válidas.'
                });
            }

            desafio.opcoes = opcoes.map(opcao => opcao.trim());
        }

        if (respostaCorreta !== undefined) {
            if (
                !Number.isInteger(respostaCorreta) ||
                respostaCorreta < 0
            ) {
                return res.status(400).json({
                    mensagem: 'Resposta correta inválida.'
                });
            }

            desafio.respostaCorreta = respostaCorreta;
        }

        if (pontos !== undefined) {
            if (!Number.isInteger(pontos) || pontos < 1) {
                return res.status(400).json({
                    mensagem: 'Os pontos devem ser um número inteiro positivo.'
                });
            }

            desafio.pontos = pontos;
        }

        if (pontoInteresse !== undefined) {
            if (!idValido(pontoInteresse)) {
                return res.status(400).json({
                    mensagem: 'Identificador do ponto de interesse inválido.'
                });
            }

            const ponto = await PointOfInterest.findById(pontoInteresse);

            if (!ponto) {
                return res.status(404).json({
                    mensagem: 'Ponto de interesse não encontrado.'
                });
            }

            desafio.pontoInteresse = pontoInteresse;
        }

        if (desafio.respostaCorreta >= desafio.opcoes.length) {
            return res.status(400).json({
                mensagem: 'A resposta correta não corresponde a uma opção existente.'
            });
        }

        await desafio.save();

        return res.json({
            mensagem: 'Desafio atualizado com sucesso!',
            desafio
        });

    } catch (error) {
        next(error);
    }
};

// Alterar estado de publicação
const alterarEstado = async (req, res, next) => {
    try {
        if (!idValido(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador do desafio inválido.'
            });
        }

        const { estadoPublicacao } = req.body;

        if (!['rascunho', 'publicado'].includes(estadoPublicacao)) {
            return res.status(400).json({
                mensagem: 'Estado de publicação inválido.'
            });
        }

        const desafio = await Challenge.findById(req.params.id);

        if (!desafio) {
            return res.status(404).json({
                mensagem: 'Desafio não encontrado.'
            });
        }

        if (estadoPublicacao === 'publicado') {
            const ponto = await PointOfInterest.findById(
                desafio.pontoInteresse
            );

            if (!ponto || ponto.estadoPublicacao !== 'publicado') {
                return res.status(400).json({
                    mensagem: 'O ponto de interesse tem de estar publicado.'
                });
            }
        }

        desafio.estadoPublicacao = estadoPublicacao;
        await desafio.save();

        return res.json({
            mensagem: 'Estado do desafio atualizado!',
            desafio
        });

    } catch (error) {
        next(error);
    }
};

// Remover desafio
const removerDesafio = async (req, res, next) => {
    try {
        if (!idValido(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador do desafio inválido.'
            });
        }

        const desafio = await Challenge.findById(req.params.id);

        if (!desafio) {
            return res.status(404).json({
                mensagem: 'Desafio não encontrado.'
            });
        }

        await ChallengeAttempt.deleteMany({
            desafio: desafio._id
        });

        await desafio.deleteOne();

        return res.json({
            mensagem: 'Desafio removido com sucesso!'
        });

    } catch (error) {
        next(error);
    }
};

// Responder a um desafio (visitante)
const responderDesafio = async (req, res, next) => {
    try {
        const { respostaEscolhida } = req.body;

        if (!Number.isInteger(respostaEscolhida)) {
            return res.status(400).json({
                mensagem: 'Seleciona uma opção válida.'
            });
        }

        if (!idValido(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador do desafio inválido.'
            });
        }

        const desafio = await Challenge.findOne({
            _id: req.params.id,
            estadoPublicacao: 'publicado'
        });

        if (!desafio) {
            return res.status(404).json({
                mensagem: 'Desafio não encontrado ou não publicado.'
            });
        }

        const ponto = await PointOfInterest.findById(
            desafio.pontoInteresse
        );

        if (!ponto || ponto.estadoPublicacao !== 'publicado') {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não disponível.'
            });
        }

        if (
            respostaEscolhida < 0 ||
            respostaEscolhida >= desafio.opcoes.length
        ) {
            return res.status(400).json({
                mensagem: 'A opção selecionada não é válida.'
            });
        }

        const sessaoId = req.sessaoVisitante.id;

        const tentativaExistente = await ChallengeAttempt.findOne({
            sessaoVisitante: sessaoId,
            desafio: desafio._id
        });

        if (tentativaExistente) {
            return res.status(409).json({
                mensagem: 'Já respondeste a este desafio.',
                correta: tentativaExistente.correta,
                pontosObtidos: tentativaExistente.pontosObtidos
            });
        }

        const correta = respostaEscolhida === desafio.respostaCorreta;
        const pontosObtidos = correta ? desafio.pontos : 0;

        try {
            const tentativa = await ChallengeAttempt.create({
                sessaoVisitante: sessaoId,
                desafio: desafio._id,
                respostaEscolhida,
                correta,
                pontosObtidos
            });

            const novasDistincoes = await atribuirDistincoes(sessaoId);

            return res.status(201).json({
                mensagem: correta
                    ? 'Resposta correta!'
                    : 'Resposta incorreta.',
                correta,
                pontosObtidos,
                tentativa,
                novasDistincoes
            });

        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({
                    mensagem: 'Já respondeste a este desafio.'
                });
            }

            throw error;
        }

    } catch (error) {
        next(error);
    }
};

// Consultar pontuação da visita
const consultarPontuacao = async (req, res, next) => {
    try {
        const resultado = await ChallengeAttempt.aggregate([
            {
                $match: {
                    sessaoVisitante: new mongoose.Types.ObjectId(
                        req.sessaoVisitante.id
                    )
                }
            },
            {
                $group: {
                    _id: null,
                    pontos: {
                        $sum: '$pontosObtidos'
                    },
                    desafiosRespondidos: {
                        $sum: 1
                    },
                    respostasCorretas: {
                        $sum: {
                            $cond: ['$correta', 1, 0]
                        }
                    }
                }
            }
        ]);

        return res.json({
            pontos: resultado[0]?.pontos || 0,
            desafiosRespondidos: resultado[0]?.desafiosRespondidos || 0,
            respostasCorretas: resultado[0]?.respostasCorretas || 0
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    criarDesafio,
    listarDesafios,
    listarDesafiosPublicados,
    editarDesafio,
    alterarEstado,
    removerDesafio,
    responderDesafio,
    consultarPontuacao
};
