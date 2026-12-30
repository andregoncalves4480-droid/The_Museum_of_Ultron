
const Product = require('../models/Product');
const uploads = require('../middleware/uploads');
const fs = require('fs');
const path = require('path');
const deleteImageFile = require('../utils/deleteImageFile');

// Validar e obter paginação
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

// Obter ordenação
const obterOrdenacao = (query, ordenacaoPadrao) => {
    const camposPermitidos = {
        nome: 'nome',
        preco: 'preco',
        data: 'createdAt'
    };

    const campo = camposPermitidos[query.ordenarPor] || ordenacaoPadrao;
    const direcao = query.ordem === 'desc' ? -1 : 1;

    return { [campo]: direcao };
};

// Aplicar filtros de preço
const aplicarFiltrosPreco = (req, res, filtro) => {
    if (req.query.precoMin !== undefined) {
        const precoMin = Number(req.query.precoMin);

        if (!Number.isFinite(precoMin) || precoMin < 0) {
            res.status(400).json({
                mensagem: 'Preço mínimo inválido.'
            });
            return false;
        }

        filtro.preco = {
            ...filtro.preco,
            $gte: precoMin
        };
    }

    if (req.query.precoMax !== undefined) {
        const precoMax = Number(req.query.precoMax);

        if (!Number.isFinite(precoMax) || precoMax < 0) {
            res.status(400).json({
                mensagem: 'Preço máximo inválido.'
            });
            return false;
        }

        filtro.preco = {
            ...filtro.preco,
            $lte: precoMax
        };
    }

    if (
        filtro.preco?.$gte !== undefined &&
        filtro.preco?.$lte !== undefined &&
        filtro.preco.$gte > filtro.preco.$lte
    ) {
        res.status(400).json({
            mensagem: 'O preço mínimo não pode ser superior ao preço máximo.'
        });
        return false;
    }

    return true;
};

// Aplicar filtro de categoria
const aplicarFiltroCategoria = (req, res, filtro) => {
    if (req.query.categoria !== undefined) {
        const categoria = req.query.categoria.trim().toLowerCase();

        if (!categoria) {
            res.status(400).json({
                mensagem: 'A categoria não pode estar vazia.'
            });
            return false;
        }

        filtro.categoria = categoria;
    }

    return true;
};

// Criar produto
const criarProduto = async (req, res, next) => {
    try {
        const {
            nome,
            descricao,
            categoria,
            preco,
            stock,
            imagem
        } = req.body;

        if (
            !nome ||
            !descricao ||
            !categoria ||
            !categoria.trim() ||
            preco === undefined ||
            stock === undefined ||
            !Number.isFinite(Number(preco)) ||
            !Number.isInteger(Number(stock)) ||
            Number(preco) < 0 ||
            Number(stock) < 0
        ) {
            return res.status(400).json({
                mensagem: 'Dados do produto inválidos.'
            });
        }

        const caminhoImagem = req.body.base64image
            ? await uploads(req, 'products')
            : imagem || null;

        if (req.body.base64image && !caminhoImagem) {
            return res.status(500).json({
                mensagem: 'Não foi possível guardar a imagem do produto.'
            });
        }

        const produto = await Product.create({
            nome,
            descricao,
            categoria: categoria.trim().toLowerCase(),
            preco: Number(preco),
            stock: Number(stock),
            imagem: caminhoImagem
        });

        return res.status(201).json({
            mensagem: 'Produto criado com sucesso!',
            produto
        });

    } catch (error) {
        next(error);
    }
};

// Listar produtos do backoffice
const listarProdutos = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {};

        // Filtrar por estado de publicação
        if (req.query.estado) {
            const estadosPermitidos = ['rascunho', 'publicado'];

            if (!estadosPermitidos.includes(req.query.estado)) {
                return res.status(400).json({
                    mensagem: 'Estado de publicação inválido.'
                });
            }

            filtro.estadoPublicacao = req.query.estado;
        }

        // Pesquisar por nome
        if (req.query.pesquisa) {
            filtro.nome = {
                $regex: escaparRegex(req.query.pesquisa),
                $options: 'i'
            };
        }

        // Filtrar por categoria
        if (!aplicarFiltroCategoria(req, res, filtro)) {
            return;
        }

        // Filtrar por preço
        if (!aplicarFiltrosPreco(req, res, filtro)) {
            return;
        }

        const ordenacao = obterOrdenacao(req.query, 'createdAt');

        const [produtos, total] = await Promise.all([
            Product.find(filtro)
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Product.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: produtos.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                estado: req.query.estado || null,
                pesquisa: req.query.pesquisa || null,
                categoria: req.query.categoria || null,
                precoMin: req.query.precoMin || null,
                precoMax: req.query.precoMax || null,
                ordenarPor: req.query.ordenarPor || 'data',
                ordem: req.query.ordem || 'desc'
            },
            produtos
        });

    } catch (error) {
        next(error);
    }
};

// Listar produtos publicados (loja)
const listarProdutosPublicados = async (req, res, next) => {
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
        if (req.query.pesquisa) {
            filtro.nome = {
                $regex: escaparRegex(req.query.pesquisa),
                $options: 'i'
            };
        }

        // Filtrar por categoria
        if (!aplicarFiltroCategoria(req, res, filtro)) {
            return;
        }

        // Filtrar por preço
        if (!aplicarFiltrosPreco(req, res, filtro)) {
            return;
        }

        const ordenacao = obterOrdenacao(req.query, 'nome');

        const [produtos, total, categorias] = await Promise.all([
            Product.find(filtro)
                .select('-__v')
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Product.countDocuments(filtro),

            Product.distinct('categoria', { estadoPublicacao: 'publicado' })
        ]);

        return res.status(200).json({
            quantidade: produtos.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            categorias: categorias.sort((a, b) => a.localeCompare(b, 'pt')),
            filtrosAplicados: {
                pesquisa: req.query.pesquisa || null,
                categoria: req.query.categoria || null,
                precoMin: req.query.precoMin || null,
                precoMax: req.query.precoMax || null,
                ordenarPor: req.query.ordenarPor || 'nome',
                ordem: req.query.ordem || 'asc'
            },
            produtos
        });

    } catch (error) {
        next(error);
    }
};

// Consultar produto
const consultarProduto = async (req, res, next) => {
    try {
        const produto = await Product.findById(req.params.id);

        if (!produto) {
            return res.status(404).json({
                mensagem: 'Produto não encontrado.'
            });
        }

        return res.json(produto);

    } catch (error) {
        next(error);
    }
};

// Editar produto
const editarProduto = async (req, res, next) => {
    try {
        const produto = await Product.findById(req.params.id);

        if (!produto) {
            return res.status(404).json({
                mensagem: 'Produto não encontrado.'
            });
        }

        const {
            nome,
            descricao,
            categoria,
            preco,
            stock,
            imagem,
            base64image
        } = req.body;

        if (nome !== undefined) {
            if (typeof nome !== 'string' || !nome.trim()) {
                return res.status(400).json({
                    mensagem: 'O nome não pode estar vazio.'
                });
            }

            produto.nome = nome.trim();
        }

        if (descricao !== undefined) {
            if (typeof descricao !== 'string' || !descricao.trim()) {
                return res.status(400).json({
                    mensagem: 'A descrição não pode estar vazia.'
                });
            }

            produto.descricao = descricao.trim();
        }

        if (categoria !== undefined) {
            if (typeof categoria !== 'string' || !categoria.trim()) {
                return res.status(400).json({
                    mensagem: 'A categoria não pode estar vazia.'
                });
            }

            produto.categoria = categoria.trim().toLowerCase();
        }

        if (preco !== undefined) {
            if (!Number.isFinite(Number(preco)) || Number(preco) < 0) {
                return res.status(400).json({
                    mensagem: 'Preço inválido.'
                });
            }

            produto.preco = Number(preco);
        }

        if (stock !== undefined) {
            if (!Number.isInteger(Number(stock)) || Number(stock) < 0) {
                return res.status(400).json({
                    mensagem: 'Stock inválido.'
                });
            }

            produto.stock = Number(stock);
        }

        let fotografiaAnterior;

        if (base64image) {
            const caminhoImagem = await uploads(req, 'products');

            if (!caminhoImagem) {
                return res.status(500).json({
                    mensagem: 'Não foi possível guardar a imagem do produto.'
                });
            }

            fotografiaAnterior = produto.imagem;
            produto.imagem = caminhoImagem;
        } else if (imagem !== undefined) {
            fotografiaAnterior = produto.imagem;
            produto.imagem = imagem || null;
        }

        await produto.save();
        eliminarImagemProduto(fotografiaAnterior);

        return res.json({
            mensagem: 'Produto atualizado com sucesso!',
            produto
        });

    } catch (error) {
        next(error);
    }
};

// Alterar publicação
const alterarPublicacao = async (req, res, next) => {
    try {
        const { estadoPublicacao } = req.body;

        if (!['rascunho', 'publicado'].includes(estadoPublicacao)) {
            return res.status(400).json({
                mensagem: 'Estado de publicação inválido.'
            });
        }

        const produto = await Product.findByIdAndUpdate(
            req.params.id,
            { estadoPublicacao },
            { new: true, runValidators: true }
        );

        if (!produto) {
            return res.status(404).json({
                mensagem: 'Produto não encontrado.'
            });
        }

        return res.json({
            mensagem: 'Publicação atualizada!',
            produto
        });

    } catch (error) {
        next(error);
    }
};

// Remover produto
const removerProduto = async (req, res, next) => {
    try {
        const produto = await Product.findById(req.params.id);

        if (!produto) {
            return res.status(404).json({
                mensagem: 'Produto não encontrado.'
            });
        }

        await produto.deleteOne();
        eliminarImagemProduto(produto.imagem);

        return res.json({
            mensagem: 'Produto removido com sucesso!'
        });

    } catch (error) {
        next(error);
    }
};

const eliminarImagemProduto = (caminhoImagem) => {
    deleteImageFile(caminhoImagem);
    if (!caminhoImagem || !caminhoImagem.startsWith('images/products/')) {
        return;
    }

    const caminhoCompleto = path.join(
        __dirname,
        '..',
        'images',
        'products',
        path.basename(caminhoImagem)
    );

    if (fs.existsSync(caminhoCompleto)) {
        fs.unlinkSync(caminhoCompleto);
    }
};

module.exports = {
    criarProduto,
    listarProdutos,
    listarProdutosPublicados,
    consultarProduto,
    editarProduto,
    alterarPublicacao,
    removerProduto
};
