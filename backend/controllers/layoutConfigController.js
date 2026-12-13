
const mongoose = require('mongoose');

const LayoutConfig = require('../models/LayoutConfig');
const PointOfInterest = require('../models/PointOfInterest');

const MODELOS_PERMITIDOS = [
    'imagem-destaque',
    'imagem-texto'
];

const SECOES_PERMITIDAS = [
    'descricao',
    'galeria',
    'video',
    'documentos'
];

const SECOES_OPCIONAIS = [
    'galeria',
    'video',
    'documentos'
];

const ESTADOS_PERMITIDOS = [
    'rascunho',
    'publicado'
];

// Validar identificadores MongoDB
const idValido = (id) => {
    return mongoose.Types.ObjectId.isValid(id);
};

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

// Criar configuração de layout
const criarLayout = async (req, res) => {
    try {
        const {
            pontoInteresse,
            modelo,
            ordemSecoes,
            secoesAtivas
        } = req.body;

        if (!pontoInteresse || !modelo) {
            return res.status(400).json({
                mensagem: 'Indica o ponto de interesse e o modelo.'
            });
        }

        if (!idValido(pontoInteresse)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        if (!MODELOS_PERMITIDOS.includes(modelo)) {
            return res.status(400).json({
                mensagem: 'Modelo de apresentação inválido.'
            });
        }

        if (
            ordemSecoes !== undefined &&
            (
                !Array.isArray(ordemSecoes) ||
                ordemSecoes.length !== 4 ||
                new Set(ordemSecoes).size !== 4 ||
                !ordemSecoes.every(secao =>
                    SECOES_PERMITIDAS.includes(secao)
                )
            )
        ) {
            return res.status(400).json({
                mensagem: 'A ordem das secções é inválida.'
            });
        }

        if (
            secoesAtivas !== undefined &&
            (
                !Array.isArray(secoesAtivas) ||
                !secoesAtivas.every(secao =>
                    SECOES_OPCIONAIS.includes(secao)
                ) ||
                new Set(secoesAtivas).size !== secoesAtivas.length
            )
        ) {
            return res.status(400).json({
                mensagem: 'As secções selecionadas são inválidas.'
            });
        }

        const ponto = await PointOfInterest.findById(pontoInteresse);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        const existeLayout = await LayoutConfig.findOne({
            pontoInteresse
        });

        if (existeLayout) {
            return res.status(409).json({
                mensagem: 'Este ponto já possui uma configuração de layout.'
            });
        }

        const novoLayout = await LayoutConfig.create({
            pontoInteresse,
            modelo,
            ordemSecoes,
            secoesAtivas,
            estadoPublicacao: 'rascunho',
            criadoPor: req.utilizador.id
        });

        return res.status(201).json({
            mensagem: 'Configuração de layout criada com sucesso!',
            layout: novoLayout
        });

    } catch (error) {
        console.error('Erro ao criar layout:', error);

        if (error.name === 'ValidationError') {
            return res.status(400).json({
                mensagem: 'Os dados da configuração são inválidos.'
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                mensagem: 'Este ponto já possui uma configuração de layout.'
            });
        }

        return res.status(500).json({
            mensagem: 'Erro ao criar configuração de layout.'
        });
    }
};

// Listar configurações para o backoffice
const listarLayouts = async (req, res) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const {
            pagina,
            limite,
            salto
        } = paginacao;

        const {
            pesquisa,
            estado,
            modelo,
            pontoInteresse,
            ordenarPor,
            ordem
        } = req.query;

        const filtro = {};

        // Utilizadores só consultam os próprios layouts
        if (req.utilizador.role === 'utilizador') {
            filtro.criadoPor = req.utilizador.id;
        }

        if (estado) {
            if (!ESTADOS_PERMITIDOS.includes(estado)) {
                return res.status(400).json({
                    mensagem: 'Estado de publicação inválido.'
                });
            }

            filtro.estadoPublicacao = estado;
        }

        if (modelo) {
            if (!MODELOS_PERMITIDOS.includes(modelo)) {
                return res.status(400).json({
                    mensagem: 'Modelo de apresentação inválido.'
                });
            }

            filtro.modelo = modelo;
        }

        if (pontoInteresse) {
            if (!idValido(pontoInteresse)) {
                return res.status(400).json({
                    mensagem: 'Identificador do ponto de interesse inválido.'
                });
            }

            filtro.pontoInteresse = pontoInteresse;
        }

        // Pesquisar pelo título do ponto de interesse
        if (pesquisa && pesquisa.trim()) {
            const pontos = await PointOfInterest.find({
                titulo: {
                    $regex: escaparRegex(pesquisa.trim()),
                    $options: 'i'
                }
            }).select('_id');

            filtro.pontoInteresse = {
                ...(filtro.pontoInteresse
                    ? { $eq: filtro.pontoInteresse }
                    : {}),
                $in: pontos.map(ponto => ponto._id)
            };
        }

        const camposOrdenacao = {
            data: 'createdAt',
            modelo: 'modelo',
            estado: 'estadoPublicacao'
        };

        const campoOrdenacao =
            camposOrdenacao[ordenarPor] || 'createdAt';

        const direcao = ordem === 'asc' ? 1 : -1;

        const [layouts, total] = await Promise.all([
            LayoutConfig.find(filtro)
                .populate('pontoInteresse', 'titulo categoria')
                .populate('criadoPor', 'nome')
                .sort({
                    [campoOrdenacao]: direcao,
                    _id: 1
                })
                .skip(salto)
                .limit(limite),

            LayoutConfig.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: layouts.length,
            total,
            pagina,
            limite,
            totalPaginas: Math.ceil(total / limite),
            layouts
        });

    } catch (error) {
        console.error('Erro ao listar layouts:', error);

        return res.status(500).json({
            mensagem: 'Erro ao consultar configurações de layout.'
        });
    }
};

// Consultar layout publicado de um ponto
const consultarLayoutPublicado = async (req, res) => {
    try {
        const { pontoId } = req.params;

        if (!idValido(pontoId)) {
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

        const layout = await LayoutConfig.findOne({
            pontoInteresse: pontoId,
            estadoPublicacao: 'publicado'
        });

        if (!layout) {
            return res.status(200).json({ layout: null });
        }

        return res.status(200).json({
            layout
        });

    } catch (error) {
        console.error('Erro ao consultar layout público:', error);

        return res.status(500).json({
            mensagem: 'Erro ao consultar configuração de layout.'
        });
    }
};

// Editar configuração
const editarLayout = async (req, res) => {
    try {
        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({
                mensagem: 'Identificador do layout inválido.'
            });
        }

        const layout = await LayoutConfig.findById(id);

        if (!layout) {
            return res.status(404).json({
                mensagem: 'Configuração de layout não encontrada.'
            });
        }

        if (req.utilizador.role === 'utilizador') {
            if (
                layout.criadoPor.toString() !== req.utilizador.id ||
                layout.estadoPublicacao !== 'rascunho'
            ) {
                return res.status(403).json({
                    mensagem: 'Só podes editar os teus próprios layouts em rascunho.'
                });
            }
        }

        const {
            modelo,
            ordemSecoes,
            secoesAtivas
        } = req.body;

        if (modelo !== undefined) {
            if (!MODELOS_PERMITIDOS.includes(modelo)) {
                return res.status(400).json({
                    mensagem: 'Modelo de apresentação inválido.'
                });
            }

            layout.modelo = modelo;
        }

        if (ordemSecoes !== undefined) {
            if (
                !Array.isArray(ordemSecoes) ||
                ordemSecoes.length !== 4 ||
                new Set(ordemSecoes).size !== 4 ||
                !ordemSecoes.every(secao =>
                    SECOES_PERMITIDAS.includes(secao)
                )
            ) {
                return res.status(400).json({
                    mensagem: 'A ordem das secções é inválida.'
                });
            }

            layout.ordemSecoes = ordemSecoes;
        }

        if (secoesAtivas !== undefined) {
            if (
                !Array.isArray(secoesAtivas) ||
                !secoesAtivas.every(secao =>
                    SECOES_OPCIONAIS.includes(secao)
                ) ||
                new Set(secoesAtivas).size !== secoesAtivas.length
            ) {
                return res.status(400).json({
                    mensagem: 'As secções selecionadas são inválidas.'
                });
            }

            layout.secoesAtivas = secoesAtivas;
        }

        await layout.save();

        return res.status(200).json({
            mensagem: 'Configuração de layout atualizada com sucesso!',
            layout
        });

    } catch (error) {
        console.error('Erro ao editar layout:', error);

        return res.status(500).json({
            mensagem: 'Erro ao editar configuração de layout.'
        });
    }
};

// Alterar estado de publicação
const alterarEstado = async (req, res) => {
    try {
        const { id } = req.params;
        const { estadoPublicacao } = req.body;

        if (!idValido(id)) {
            return res.status(400).json({
                mensagem: 'Identificador do layout inválido.'
            });
        }

        if (!ESTADOS_PERMITIDOS.includes(estadoPublicacao)) {
            return res.status(400).json({
                mensagem: 'Estado de publicação inválido.'
            });
        }

        const layout = await LayoutConfig.findById(id);

        if (!layout) {
            return res.status(404).json({
                mensagem: 'Configuração de layout não encontrada.'
            });
        }

        if (estadoPublicacao === 'publicado') {
            const ponto = await PointOfInterest.findById(
                layout.pontoInteresse
            );

            if (!ponto || ponto.estadoPublicacao !== 'publicado') {
                return res.status(400).json({
                    mensagem: 'O ponto de interesse tem de estar publicado.'
                });
            }
        }

        layout.estadoPublicacao = estadoPublicacao;

        await layout.save();

        return res.status(200).json({
            mensagem: 'Estado da configuração alterado com sucesso!',
            layout
        });

    } catch (error) {
        console.error('Erro ao alterar estado do layout:', error);

        return res.status(500).json({
            mensagem: 'Erro ao alterar estado da configuração.'
        });
    }
};

// Remover configuração
const removerLayout = async (req, res) => {
    try {
        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({
                mensagem: 'Identificador do layout inválido.'
            });
        }

        const layout = await LayoutConfig.findById(id);

        if (!layout) {
            return res.status(404).json({
                mensagem: 'Configuração de layout não encontrada.'
            });
        }

        await LayoutConfig.findByIdAndDelete(id);

        return res.status(200).json({
            mensagem: 'Configuração de layout removida com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao remover layout:', error);

        return res.status(500).json({
            mensagem: 'Erro ao remover configuração de layout.'
        });
    }
};

module.exports = {
    criarLayout,
    listarLayouts,
    consultarLayoutPublicado,
    editarLayout,
    alterarEstado,
    removerLayout
};
