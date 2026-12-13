
const mongoose = require('mongoose');
const Percurso = require('../models/Percurso');
const PointOfInterest = require('../models/PointOfInterest');

// Validar os pontos de interesse
const validarPontos = async (pontos) => {
    if (!Array.isArray(pontos)) {
        return false;
    }

    if (!pontos.every(id => mongoose.Types.ObjectId.isValid(id))) {
        return false;
    }

    if (new Set(pontos.map(id => id.toString())).size !== pontos.length) {
        return false;
    }

    const quantidade = await PointOfInterest.countDocuments({
        _id: { $in: pontos }
    });

    return quantidade === pontos.length;
};

// Obter paginação
const obterPaginacao = (query) => {
    const pagina = Number.parseInt(query.pagina, 10) || 1;
    const limite = Number.parseInt(query.limite, 10) || 10;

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

// Aplicar filtros de duração
const aplicarFiltrosDuracao = (req, res, filtro) => {
    if (req.query.duracaoMin !== undefined) {
        const duracaoMin = Number(req.query.duracaoMin);

        if (
            !Number.isInteger(duracaoMin) ||
            duracaoMin < 1
        ) {
            res.status(400).json({
                mensagem: 'A duração mínima deve ser um número inteiro positivo.'
            });
            return false;
        }

        filtro.duracaoEstimada = {
            ...filtro.duracaoEstimada,
            $gte: duracaoMin
        };
    }

    if (req.query.duracaoMax !== undefined) {
        const duracaoMax = Number(req.query.duracaoMax);

        if (
            !Number.isInteger(duracaoMax) ||
            duracaoMax < 1
        ) {
            res.status(400).json({
                mensagem: 'A duração máxima deve ser um número inteiro positivo.'
            });
            return false;
        }

        filtro.duracaoEstimada = {
            ...filtro.duracaoEstimada,
            $lte: duracaoMax
        };
    }

    if (
        filtro.duracaoEstimada?.$gte !== undefined &&
        filtro.duracaoEstimada?.$lte !== undefined &&
        filtro.duracaoEstimada.$gte > filtro.duracaoEstimada.$lte
    ) {
        res.status(400).json({
            mensagem: 'A duração mínima não pode ser superior à duração máxima.'
        });
        return false;
    }

    return true;
};

// Obter ordenação
const obterOrdenacao = (query, ordenacaoPadrao) => {
    const camposPermitidos = {
        nome: 'nome',
        duracao: 'duracaoEstimada',
        data: 'createdAt'
    };

    const campo = camposPermitidos[query.ordenarPor] || ordenacaoPadrao;
    const direcao = query.ordem === 'asc' ? 1 : -1;

    return { [campo]: direcao };
};

// Criar percurso
const criarPercurso = async (req, res, next) => {
    try {
        const {
            nome,
            descricao,
            duracaoEstimada,
            pontosInteresse
        } = req.body;

        if (
            !nome ||
            !descricao ||
            duracaoEstimada === undefined
        ) {
            return res.status(400).json({
                mensagem: 'Preenche todos os campos obrigatórios.'
            });
        }

        if (
            typeof nome !== 'string' ||
            !nome.trim() ||
            typeof descricao !== 'string' ||
            !descricao.trim()
        ) {
            return res.status(400).json({
                mensagem: 'O nome e a descrição são inválidos.'
            });
        }

        if (
            !Number.isInteger(duracaoEstimada) ||
            duracaoEstimada < 1
        ) {
            return res.status(400).json({
                mensagem: 'A duração estimada deve ser um número inteiro positivo.'
            });
        }

        const pontos = pontosInteresse || [];

        if (!await validarPontos(pontos)) {
            return res.status(400).json({
                mensagem: 'A lista de pontos de interesse é inválida.'
            });
        }

        const novoPercurso = await Percurso.create({
            nome: nome.trim(),
            descricao: descricao.trim(),
            duracaoEstimada,
            pontosInteresse: pontos,
            estadoPublicacao: 'rascunho',
            criadoPor: req.utilizador.id
        });

        return res.status(201).json({
            mensagem: 'Percurso criado com sucesso!',
            percurso: novoPercurso
        });

    } catch (error) {
        next(error);
    }
};

// Listar percursos para o backoffice
const listarPercursos = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {};

        // O utilizador só consulta os seus próprios percursos
        if (req.utilizador.role === 'utilizador') {
            filtro.criadoPor = req.utilizador.id;
        }

        // Filtrar por estado de publicação
        if (req.query.estadoPublicacao) {
            if (!['rascunho', 'publicado'].includes(req.query.estadoPublicacao)) {
                return res.status(400).json({
                    mensagem: 'Estado de publicação inválido.'
                });
            }

            filtro.estadoPublicacao = req.query.estadoPublicacao;
        }

        // Pesquisar por nome
        if (req.query.pesquisa !== undefined) {
            if (
                typeof req.query.pesquisa !== 'string' ||
                !req.query.pesquisa.trim()
            ) {
                return res.status(400).json({
                    mensagem: 'O termo de pesquisa não pode estar vazio.'
                });
            }

            filtro.nome = {
                $regex: escaparRegex(req.query.pesquisa.trim()),
                $options: 'i'
            };
        }

        // Filtrar por duração
        if (!aplicarFiltrosDuracao(req, res, filtro)) {
            return;
        }

        const ordenacao = obterOrdenacao(req.query, 'createdAt');

        const [percursos, total] = await Promise.all([
            Percurso.find(filtro)
                .populate({
                    path: 'pontosInteresse',
                    select: 'titulo categoria imagem estadoPublicacao'
                })
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Percurso.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: percursos.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                estadoPublicacao: req.query.estadoPublicacao || null,
                pesquisa: req.query.pesquisa || null,
                duracaoMin: req.query.duracaoMin || null,
                duracaoMax: req.query.duracaoMax || null,
                ordenarPor: req.query.ordenarPor || 'data',
                ordem: req.query.ordem || 'desc'
            },
            percursos
        });

    } catch (error) {
        next(error);
    }
};

// Listar percursos publicados para visitantes
const listarPercursosPublicados = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {
            estadoPublicacao: 'publicado'
        };

        // Pesquisar por nome
        if (req.query.pesquisa !== undefined) {
            if (
                typeof req.query.pesquisa !== 'string' ||
                !req.query.pesquisa.trim()
            ) {
                return res.status(400).json({
                    mensagem: 'O termo de pesquisa não pode estar vazio.'
                });
            }

            filtro.nome = {
                $regex: escaparRegex(req.query.pesquisa.trim()),
                $options: 'i'
            };
        }

        // Filtrar por duração
        if (!aplicarFiltrosDuracao(req, res, filtro)) {
            return;
        }

        const ordenacao = obterOrdenacao(req.query, 'nome');

        const [percursos, total] = await Promise.all([
            Percurso.find(filtro)
                .populate({
                    path: 'pontosInteresse',
                    match: { estadoPublicacao: 'publicado' },
                    select: 'titulo descricao categoria imagem sala'
                })
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Percurso.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: percursos.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                pesquisa: req.query.pesquisa || null,
                duracaoMin: req.query.duracaoMin || null,
                duracaoMax: req.query.duracaoMax || null,
                ordenarPor: req.query.ordenarPor || 'nome',
                ordem: req.query.ordem || 'asc'
            },
            percursos
        });

    } catch (error) {
        next(error);
    }
};

// Consultar um percurso publicado
const consultarPercursoPublicado = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador de percurso inválido.'
            });
        }

        const percurso = await Percurso.findOne({
            _id: req.params.id,
            estadoPublicacao: 'publicado'
        }).populate({
            path: 'pontosInteresse',
            match: { estadoPublicacao: 'publicado' },
            select: 'titulo descricao categoria imagem sala'
        });

        if (!percurso) {
            return res.status(404).json({
                mensagem: 'Percurso não encontrado.'
            });
        }

        return res.status(200).json({ percurso });

    } catch (error) {
        next(error);
    }
};

// Editar percurso
const editarPercurso = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador de percurso inválido.'
            });
        }

        const percurso = await Percurso.findById(req.params.id);

        if (!percurso) {
            return res.status(404).json({
                mensagem: 'Percurso não encontrado.'
            });
        }

        // O utilizador só pode editar os seus próprios rascunhos
        if (req.utilizador.role === 'utilizador') {
            if (
                percurso.criadoPor.toString() !== req.utilizador.id ||
                percurso.estadoPublicacao !== 'rascunho'
            ) {
                return res.status(403).json({
                    mensagem: 'Só podes editar os teus próprios percursos em rascunho.'
                });
            }
        }

        const {
            nome,
            descricao,
            duracaoEstimada,
            pontosInteresse
        } = req.body;

        if (nome !== undefined) {
            if (typeof nome !== 'string' || !nome.trim()) {
                return res.status(400).json({
                    mensagem: 'O nome não pode estar vazio.'
                });
            }

            percurso.nome = nome.trim();
        }

        if (descricao !== undefined) {
            if (typeof descricao !== 'string' || !descricao.trim()) {
                return res.status(400).json({
                    mensagem: 'A descrição não pode estar vazia.'
                });
            }

            percurso.descricao = descricao.trim();
        }

        if (duracaoEstimada !== undefined) {
            if (
                !Number.isInteger(duracaoEstimada) ||
                duracaoEstimada < 1
            ) {
                return res.status(400).json({
                    mensagem: 'A duração estimada é inválida.'
                });
            }

            percurso.duracaoEstimada = duracaoEstimada;
        }

        if (pontosInteresse !== undefined) {
            if (!await validarPontos(pontosInteresse)) {
                return res.status(400).json({
                    mensagem: 'A lista de pontos de interesse é inválida.'
                });
            }

            percurso.pontosInteresse = pontosInteresse;
        }

        await percurso.save();

        return res.status(200).json({
            mensagem: 'Percurso atualizado com sucesso!',
            percurso
        });

    } catch (error) {
        next(error);
    }
};

// Alterar estado de publicação
const alterarEstado = async (req, res, next) => {
    try {
        const { estadoPublicacao } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador de percurso inválido.'
            });
        }

        if (!['rascunho', 'publicado'].includes(estadoPublicacao)) {
            return res.status(400).json({
                mensagem: 'Estado de publicação inválido.'
            });
        }

        const percurso = await Percurso.findById(req.params.id);

        if (!percurso) {
            return res.status(404).json({
                mensagem: 'Percurso não encontrado.'
            });
        }

        // Um percurso publicado tem de ter pontos publicados
        if (estadoPublicacao === 'publicado') {
            if (percurso.pontosInteresse.length === 0) {
                return res.status(400).json({
                    mensagem: 'Adiciona pelo menos um ponto antes de publicar.'
                });
            }

            const pontosPublicados = await PointOfInterest.countDocuments({
                _id: { $in: percurso.pontosInteresse },
                estadoPublicacao: 'publicado'
            });

            if (pontosPublicados !== percurso.pontosInteresse.length) {
                return res.status(400).json({
                    mensagem: 'Todos os pontos do percurso têm de estar publicados.'
                });
            }
        }

        percurso.estadoPublicacao = estadoPublicacao;
        await percurso.save();

        return res.status(200).json({
            mensagem: 'Estado do percurso alterado com sucesso!',
            percurso
        });

    } catch (error) {
        next(error);
    }
};

// Remover percurso
const removerPercurso = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador de percurso inválido.'
            });
        }

        const percurso = await Percurso.findById(req.params.id);

        if (!percurso) {
            return res.status(404).json({
                mensagem: 'Percurso não encontrado.'
            });
        }

        await percurso.deleteOne();

        return res.status(200).json({
            mensagem: 'Percurso removido com sucesso!'
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    criarPercurso,
    listarPercursos,
    listarPercursosPublicados,
    consultarPercursoPublicado,
    editarPercurso,
    alterarEstado,
    removerPercurso
};
