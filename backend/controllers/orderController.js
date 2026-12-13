
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const crypto = require('crypto');

// Configuração da paginação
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

// Finalizar compra
const finalizarCompra = async (req, res, next) => {
    const stockReservado = [];

    try {
        const { produtos, nome, email } = req.body;

        if (
            typeof nome !== 'string' ||
            !nome.trim() ||
            nome.trim().length > 120 ||
            typeof email !== 'string' ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            email.trim().length > 254
        ) {
            return res.status(400).json({
                mensagem: 'Indica um nome e um endereço de email válidos.'
            });
        }

        if (!Array.isArray(produtos) || produtos.length === 0) {
            return res.status(400).json({
                mensagem: 'O carrinho está vazio.'
            });
        }

        // Validar e juntar produtos repetidos
        const quantidades = new Map();

        for (const item of produtos) {
            if (
                !item.produto ||
                !mongoose.Types.ObjectId.isValid(item.produto) ||
                !Number.isInteger(item.quantidade) ||
                item.quantidade < 1
            ) {
                return res.status(400).json({
                    mensagem: 'Existem produtos ou quantidades inválidas.'
                });
            }

            const id = item.produto.toString();

            quantidades.set(
                id,
                (quantidades.get(id) || 0) + item.quantidade
            );
        }

        const linhasEncomenda = [];
        let total = 0;

        // Verificar disponibilidade e reservar stock
        for (const [produtoId, quantidade] of quantidades) {
            const produto = await Product.findOneAndUpdate(
                {
                    _id: produtoId,
                    estadoPublicacao: 'publicado',
                    stock: { $gte: quantidade }
                },
                {
                    $inc: { stock: -quantidade }
                },
                {
                    new: true
                }
            );

            if (!produto) {
                throw new Error(
                    `Produto indisponível ou stock insuficiente: ${produtoId}`
                );
            }

            stockReservado.push({
                produtoId,
                quantidade
            });

            const subtotal = produto.preco * quantidade;

            total += subtotal;

            linhasEncomenda.push({
                produto: produto._id,
                nome: produto.nome,
                precoUnitario: produto.preco,
                quantidade,
                subtotal
            });
        }

        // Pagamento simulado
        const encomenda = await Order.create({
            sessaoVisitante: req.sessaoVisitante.id,
            cliente: {
                nome: nome.trim(),
                email: email.trim().toLowerCase()
            },
            produtos: linhasEncomenda,
            total,
            estado: 'pago',
            pagamento: {
                tipo: 'simulado',
                referencia: crypto.randomUUID(),
                dataPagamento: new Date()
            }
        });

        // Notificar o backoffice de uma nova encomenda
        const io = req.app.get('io');

        if (io) {
            io.to('backoffice').emit('nova_encomenda', {
                mensagem: 'Foi recebida uma nova encomenda.',
                encomenda: {
                    id: encomenda._id,
                    total: encomenda.total,
                    estado: encomenda.estado,
                    quantidadeProdutos: encomenda.produtos.length,
                    dataCriacao: encomenda.createdAt
                }
            });
        }

        return res.status(201).json({
            mensagem: 'Compra realizada com sucesso!',
            encomenda
        });

    } catch (error) {
        // Devolver o stock se a compra não for concluída
        for (const item of stockReservado) {
            await Product.updateOne(
                { _id: item.produtoId },
                { $inc: { stock: item.quantidade } }
            );
        }

        if (error.message.startsWith('Produto indisponível')) {
            return res.status(400).json({
                mensagem: error.message
            });
        }

        next(error);
    }
};

// Consultar encomendas da visita
const minhasEncomendas = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {
            sessaoVisitante: req.sessaoVisitante.id
        };

        const [encomendas, total] = await Promise.all([
            Order.find(filtro)
                .sort({ createdAt: -1 })
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Order.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: encomendas.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            encomendas
        });

    } catch (error) {
        next(error);
    }
};

// Consultar todas as encomendas (backoffice)
const listarEncomendas = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {};

        // Filtrar por estado
        if (req.query.estado) {
            const estadosPermitidos = [
                'pendente',
                'pago',
                'em_preparacao',
                'pronto',
                'concluido',
                'cancelado'
            ];

            if (!estadosPermitidos.includes(req.query.estado)) {
                return res.status(400).json({
                    mensagem: 'Estado de encomenda inválido.'
                });
            }

            filtro.estado = req.query.estado;
        }

        // Filtrar por data inicial
        if (req.query.dataInicio) {
            const dataInicio = new Date(req.query.dataInicio);

            if (Number.isNaN(dataInicio.getTime())) {
                return res.status(400).json({
                    mensagem: 'Data inicial inválida.'
                });
            }

            filtro.createdAt = {
                ...filtro.createdAt,
                $gte: dataInicio
            };
        }

        // Filtrar por data final
        if (req.query.dataFim) {
            const dataFim = new Date(req.query.dataFim);

            if (Number.isNaN(dataFim.getTime())) {
                return res.status(400).json({
                    mensagem: 'Data final inválida.'
                });
            }

            // Incluir o dia inteiro quando é indicada apenas a data
            if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.dataFim)) {
                dataFim.setHours(23, 59, 59, 999);
            }

            filtro.createdAt = {
                ...filtro.createdAt,
                $lte: dataFim
            };
        }

        // Verificar intervalo de datas
        if (
            filtro.createdAt?.$gte &&
            filtro.createdAt?.$lte &&
            filtro.createdAt.$gte > filtro.createdAt.$lte
        ) {
            return res.status(400).json({
                mensagem: 'A data inicial não pode ser posterior à data final.'
            });
        }

        // Filtrar por total mínimo
        if (req.query.totalMin !== undefined) {
            const totalMin = Number(req.query.totalMin);

            if (!Number.isFinite(totalMin) || totalMin < 0) {
                return res.status(400).json({
                    mensagem: 'O total mínimo é inválido.'
                });
            }

            filtro.total = {
                ...filtro.total,
                $gte: totalMin
            };
        }

        // Filtrar por total máximo
        if (req.query.totalMax !== undefined) {
            const totalMax = Number(req.query.totalMax);

            if (!Number.isFinite(totalMax) || totalMax < 0) {
                return res.status(400).json({
                    mensagem: 'O total máximo é inválido.'
                });
            }

            filtro.total = {
                ...filtro.total,
                $lte: totalMax
            };
        }

        if (
            filtro.total?.$gte !== undefined &&
            filtro.total?.$lte !== undefined &&
            filtro.total.$gte > filtro.total.$lte
        ) {
            return res.status(400).json({
                mensagem: 'O total mínimo não pode ser superior ao total máximo.'
            });
        }

        const [encomendas, total] = await Promise.all([
            Order.find(filtro)
                .populate('sessaoVisitante', '-tokenHash')
                .sort({ createdAt: -1 })
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            Order.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: encomendas.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                estado: req.query.estado || null,
                dataInicio: req.query.dataInicio || null,
                dataFim: req.query.dataFim || null,
                totalMin: req.query.totalMin || null,
                totalMax: req.query.totalMax || null
            },
            encomendas
        });

    } catch (error) {
        next(error);
    }
};

// Consultar uma encomenda
const consultarEncomenda = async (req, res, next) => {
    try {
        const encomenda = await Order.findById(req.params.id)
            .populate('sessaoVisitante', '-tokenHash');

        if (!encomenda) {
            return res.status(404).json({
                mensagem: 'Encomenda não encontrada.'
            });
        }

        return res.status(200).json(encomenda);

    } catch (error) {
        next(error);
    }
};

// Alterar estado de uma encomenda
const alterarEstadoEncomenda = async (req, res, next) => {
    try {
        const { estado } = req.body;
        const { id } = req.params;

        const estadosPermitidos = [
            'em_preparacao',
            'pronto',
            'concluido',
            'cancelado'
        ];

        if (!estado || !estadosPermitidos.includes(estado)) {
            return res.status(400).json({
                mensagem: 'Estado inválido.'
            });
        }

        const encomenda = await Order.findById(id);

        if (!encomenda) {
            return res.status(404).json({
                mensagem: 'Encomenda não encontrada.'
            });
        }

        // Definir transições permitidas
        const transicoes = {
            pago: ['em_preparacao', 'cancelado'],
            em_preparacao: ['pronto'],
            pronto: ['concluido']
        };

        const estadosSeguintes = transicoes[encomenda.estado] || [];

        if (!estadosSeguintes.includes(estado)) {
            return res.status(400).json({
                mensagem: `Não é possível alterar uma encomenda de "${encomenda.estado}" para "${estado}".`
            });
        }

        // Atualizar apenas se o estado ainda for o mesmo
        const encomendaAtualizada = await Order.findOneAndUpdate(
            {
                _id: id,
                estado: encomenda.estado
            },
            {
                $set: { estado }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!encomendaAtualizada) {
            return res.status(409).json({
                mensagem: 'A encomenda foi alterada entretanto. Atualiza os dados e tenta novamente.'
            });
        }

        // Se for cancelada, devolver o stock dos produtos
        if (estado === 'cancelado') {
            for (const item of encomenda.produtos) {
                await Product.updateOne(
                    { _id: item.produto },
                    {
                        $inc: { stock: item.quantidade }
                    }
                );
            }
        }

        // Notificar o backoffice da alteração
        const io = req.app.get('io');

        if (io) {
            const dadosNotificacao = {
                mensagem: estado === 'cancelado'
                    ? 'Uma encomenda foi cancelada.'
                    : 'O estado de uma encomenda foi atualizado.',
                encomenda: {
                    id: encomendaAtualizada._id,
                    estadoAnterior: encomenda.estado,
                    estadoAtual: encomendaAtualizada.estado,
                    total: encomendaAtualizada.total
                }
            };

            io.to('backoffice').emit(
                'estado_encomenda_atualizado',
                dadosNotificacao
            );

            if (estado === 'cancelado') {
                io.to('backoffice').emit(
                    'encomenda_cancelada',
                    dadosNotificacao
                );
            }
        }

        return res.status(200).json({
            mensagem: 'Estado da encomenda atualizado com sucesso!',
            encomenda: encomendaAtualizada
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    finalizarCompra,
    minhasEncomendas,
    listarEncomendas,
    consultarEncomenda,
    alterarEstadoEncomenda
};
