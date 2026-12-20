
const mongoose = require('mongoose');
const PointOfInterest = require('../models/PointOfInterest');
const Room = require('../models/Room');
const uploads = require('../middleware/uploads');
const fs = require('fs');
const path = require('path');
const deleteImageAsset = require('../utils/deleteImageAsset');
const QRPointOfInterest = require('../models/QRPointOfInterest');
const crypto = require('crypto');

const linkHttpValido = (valor) => {
    if (!valor) return true;
    try {
        return ['http:', 'https:'].includes(new URL(valor).protocol);
    } catch {
        return false;
    }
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

// Obter ordenação
const obterOrdenacao = (query) => {
    const camposPermitidos = {
        titulo: 'titulo',
        categoria: 'categoria',
        data: 'createdAt'
    };

    const campo = camposPermitidos[query.ordenarPor] || 'createdAt';
    const direcao = query.ordem === 'asc' ? 1 : -1;

    return { [campo]: direcao };
};

// Aplicar filtros comuns
const aplicarFiltros = (req, res, filtro) => {
    // Filtrar por categoria
    if (req.query.categoria !== undefined) {
        if (
            typeof req.query.categoria !== 'string' ||
            !req.query.categoria.trim()
        ) {
            res.status(400).json({
                mensagem: 'A categoria não pode estar vazia.'
            });
            return false;
        }

        filtro.categoria = {
            $regex: `^${escaparRegex(req.query.categoria.trim())}$`,
            $options: 'i'
        };
    }

    // Filtrar por sala
    if (req.query.sala !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(req.query.sala)) {
            res.status(400).json({
                mensagem: 'Identificador de sala inválido.'
            });
            return false;
        }

        filtro.sala = req.query.sala;
    }

    // Pesquisar por título ou descrição
    if (req.query.pesquisa !== undefined) {
        if (
            typeof req.query.pesquisa !== 'string' ||
            !req.query.pesquisa.trim()
        ) {
            res.status(400).json({
                mensagem: 'O termo de pesquisa não pode estar vazio.'
            });
            return false;
        }

        const pesquisa = escaparRegex(req.query.pesquisa.trim());

        filtro.$or = [
            { titulo: { $regex: pesquisa, $options: 'i' } },
            { descricao: { $regex: pesquisa, $options: 'i' } }
        ];
    }

    return true;
};

// Criar ponto de interesse
const criarPonto = async (req, res, next) => {
    try {
        const {
            titulo,
            descricao,
            categoria,
            sala,
            documentos,
            video,
            gerarQR
        } = req.body;

        if (video !== undefined && !linkHttpValido(video)) {
            return res.status(400).json({ mensagem: 'O vídeo deve usar uma ligação completa HTTP ou HTTPS.' });
        }
        if (documentos !== undefined && (!Array.isArray(documentos) || !documentos.every(linkHttpValido))) {
            return res.status(400).json({ mensagem: 'Os documentos devem ser ligações completas HTTP ou HTTPS.' });
        }

        // Validar campos obrigatórios
        if (
            typeof titulo !== 'string' || !titulo.trim() ||
            typeof descricao !== 'string' || !descricao.trim() ||
            typeof categoria !== 'string' || !categoria.trim() ||
            !sala
        ) {
            return res.status(400).json({
                mensagem: 'Preenche todos os campos obrigatórios.'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(sala)) {
            return res.status(400).json({
                mensagem: 'Identificador de sala inválido.'
            });
        }

        // Verificar se a sala existe
        const salaExiste = await Room.findById(sala);

        if (!salaExiste) {
            return res.status(404).json({
                mensagem: 'Sala não encontrada.'
            });
        }

        // Guardar imagem, caso tenha sido enviada
        let caminhoImagem = null;

        if (req.body.base64image) {
            caminhoImagem = await uploads(req, 'points');

            if (!caminhoImagem) {
                return res.status(500).json({
                    mensagem: 'Não foi possível guardar a imagem.'
                });
            }
        }

        // Criar ponto de interesse
        const novoPonto = await PointOfInterest.create({
            titulo: titulo.trim(),
            descricao: descricao.trim(),
            categoria: categoria.trim(),
            sala,
            imagem: caminhoImagem,
            documentos,
            video,
            criadoPor: req.utilizador.id
        });

        let qrToken = null;
        // A geração é opcional e reservada a gestores e administradores.
        if (gerarQR === true && ['administrador', 'gestor'].includes(req.utilizador.role)) {
            qrToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(qrToken).digest('hex');
            await QRPointOfInterest.create({ token: qrToken, tokenHash, ponto: novoPonto._id });
        }

        return res.status(201).json({
            mensagem: 'Ponto de interesse criado com sucesso!',
            ponto: { ...novoPonto.toObject(), qrToken }
        });

    } catch (error) {
        next(error);
    }
};

// Listar pontos de interesse do backoffice
const listarPontos = async (req, res, next) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos. A página deve ser positiva e o limite deve estar entre 1 e 100.'
            });
        }

        const filtro = {};

        // O utilizador só consulta os seus próprios pontos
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

        // Aplicar pesquisa, categoria e sala
        if (!aplicarFiltros(req, res, filtro)) {
            return;
        }

        const ordenacao = obterOrdenacao(req.query);

        const [pontos, total] = await Promise.all([
            PointOfInterest.find(filtro)
                .populate('sala', 'nome piso')
                .populate('criadoPor', 'nome email')
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            PointOfInterest.countDocuments(filtro)
        ]);

        return res.status(200).json({
            quantidade: pontos.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                estado: req.query.estado || null,
                sala: req.query.sala || null,
                categoria: req.query.categoria || null,
                pesquisa: req.query.pesquisa || null,
                ordenarPor: req.query.ordenarPor || 'data',
                ordem: req.query.ordem || 'desc'
            },
            pontos
        });

    } catch (error) {
        next(error);
    }
};

// Listar pontos de interesse publicados (público)
const listarPontosPublicados = async (req, res, next) => {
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

        // Aplicar pesquisa e categoria
        if (!aplicarFiltros(req, res, filtro)) {
            return;
        }

        // Garantir que só são apresentados pontos de salas publicadas
        if (req.query.sala) {
            const salaPublicada = await Room.findOne({
                _id: req.query.sala,
                estadoPublicacao: 'publicado'
            });

            if (!salaPublicada) {
                return res.status(200).json({
                    quantidade: 0,
                    total: 0,
                    pagina: paginacao.pagina,
                    limite: paginacao.limite,
                    totalPaginas: 0,
                    pontos: []
                });
            }
        } else {
            const salasPublicadas = await Room.distinct('_id', {
                estadoPublicacao: 'publicado'
            });

            filtro.sala = {
                $in: salasPublicadas
            };
        }

        const ordenacao = obterOrdenacao(req.query);

        const [pontos, total] = await Promise.all([
            PointOfInterest.find(filtro)
                .populate('sala', 'nome piso')
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            PointOfInterest.countDocuments(filtro)
        ]);

        const qrCodes = await QRPointOfInterest.find({ ponto: { $in: pontos.map((ponto) => ponto._id) } }).select('ponto token');
        const qrPorPonto = new Map(qrCodes.map((qr) => [String(qr.ponto), qr.token]));
        const pontosComQR = pontos.map((ponto) => ({
            ...ponto.toObject(),
            qrToken: qrPorPonto.get(String(ponto._id)) || null
        }));

        return res.status(200).json({
            quantidade: pontos.length,
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            filtrosAplicados: {
                sala: req.query.sala || null,
                categoria: req.query.categoria || null,
                pesquisa: req.query.pesquisa || null,
                ordenarPor: req.query.ordenarPor || 'data',
                ordem: req.query.ordem || 'desc'
            },
            pontos: pontosComQR
        });

    } catch (error) {
        next(error);
    }
};

// Editar ponto de interesse
const editarPonto = async (req, res, next) => {
    try {
        const pontoId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(pontoId)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        const ponto = await PointOfInterest.findById(pontoId);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        // O utilizador só pode editar os seus próprios rascunhos
        if (req.utilizador.role === 'utilizador') {
            if (
                ponto.criadoPor?.toString() !== req.utilizador.id.toString() ||
                ponto.estadoPublicacao !== 'rascunho'
            ) {
                return res.status(403).json({
                    mensagem: 'Só podes editar os teus próprios rascunhos.'
                });
            }
        }

        const {
            titulo,
            descricao,
            categoria,
            sala,
            documentos,
            video
        } = req.body;

        // Validar título
        if (titulo !== undefined) {
            if (typeof titulo !== 'string' || !titulo.trim()) {
                return res.status(400).json({
                    mensagem: 'O título não pode estar vazio.'
                });
            }

            ponto.titulo = titulo.trim();
        }

        // Validar descrição
        if (descricao !== undefined) {
            if (typeof descricao !== 'string' || !descricao.trim()) {
                return res.status(400).json({
                    mensagem: 'A descrição não pode estar vazia.'
                });
            }

            ponto.descricao = descricao.trim();
        }

        // Validar categoria
        if (categoria !== undefined) {
            if (typeof categoria !== 'string' || !categoria.trim()) {
                return res.status(400).json({
                    mensagem: 'A categoria não pode estar vazia.'
                });
            }

            ponto.categoria = categoria.trim();
        }

        // Verificar sala, caso seja alterada
        if (sala !== undefined) {
            if (!mongoose.Types.ObjectId.isValid(sala)) {
                return res.status(400).json({
                    mensagem: 'Identificador de sala inválido.'
                });
            }

            const salaExiste = await Room.findById(sala);

            if (!salaExiste) {
                return res.status(404).json({
                    mensagem: 'Sala não encontrada.'
                });
            }

            ponto.sala = sala;
        }

        if (documentos !== undefined) {
            if (!Array.isArray(documentos)) {
                return res.status(400).json({
                    mensagem: 'Os documentos devem ser enviados numa lista.'
                });
            }

            ponto.documentos = documentos;
        }

        if (video !== undefined) {
            if (typeof video !== 'string') {
                return res.status(400).json({
                    mensagem: 'O endereço do vídeo é inválido.'
                });
            }

            ponto.video = video.trim() || null;
        }

        let fotografiaAnterior = null;
        if (req.body.base64image) {
            const caminhoImagem = await uploads(req, 'points');
            if (!caminhoImagem) {
                return res.status(500).json({ mensagem: 'Não foi possível guardar a imagem do ponto.' });
            }
            fotografiaAnterior = ponto.imagem;
            ponto.imagem = caminhoImagem;
        }

        await ponto.save();
        eliminarImagem(fotografiaAnterior);

        return res.status(200).json({
            mensagem: 'Ponto de interesse atualizado com sucesso!',
            ponto
        });

    } catch (error) {
        next(error);
    }
};

// Remover ponto de interesse
const removerPonto = async (req, res, next) => {
    try {
        const pontoId = req.params.id;

        if (!mongoose.Types.ObjectId.isValid(pontoId)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        const ponto = await PointOfInterest.findById(pontoId);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        // Remover imagem associada, caso exista
        if (ponto.imagem) {
            eliminarImagem(ponto.imagem);
        }

        await ponto.deleteOne();

        return res.status(200).json({
            mensagem: 'Ponto de interesse removido com sucesso!'
        });

    } catch (error) {
        next(error);
    }
};

// Alterar estado de publicação
const alterarEstado = async (req, res, next) => {
    try {
        const pontoId = req.params.id;
        const { estadoPublicacao } = req.body;

        if (!mongoose.Types.ObjectId.isValid(pontoId)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        if (!['rascunho', 'publicado'].includes(estadoPublicacao)) {
            return res.status(400).json({
                mensagem: 'Estado de publicação inválido.'
            });
        }

        const ponto = await PointOfInterest.findById(pontoId);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        ponto.estadoPublicacao = estadoPublicacao;

        await ponto.save();

        return res.status(200).json({
            mensagem: 'Estado de publicação alterado com sucesso!',
            ponto
        });

    } catch (error) {
        next(error);
    }
};

// Alterar imagem
const alterarImagem = async (req, res, next) => {
    try {
        if (!req.body.base64image) {
            return res.status(400).json({
                mensagem: 'Envia uma imagem.'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        const ponto = await PointOfInterest.findById(req.params.id);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        const fotoAntiga = ponto.imagem;

        const caminhoImagem = await uploads(req, 'points');

        if (!caminhoImagem) {
            return res.status(500).json({
                mensagem: 'Não foi possível guardar a imagem.'
            });
        }

        ponto.imagem = caminhoImagem;

        await ponto.save();

        eliminarImagem(fotoAntiga);

        return res.status(200).json({
            mensagem: 'Imagem de ponto de interesse atualizada com sucesso!',
            imagem: ponto.imagem
        });

    } catch (error) {
        next(error);
    }
};

// Remover imagem
const removerImagem = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensagem: 'Identificador do ponto de interesse inválido.'
            });
        }

        const ponto = await PointOfInterest.findById(req.params.id);

        if (!ponto) {
            return res.status(404).json({
                mensagem: 'Ponto de interesse não encontrado.'
            });
        }

        if (!ponto.imagem) {
            return res.status(400).json({
                mensagem: 'Não tens nenhuma fotografia de ponto de interesse.'
            });
        }

        const fotografiaAntiga = ponto.imagem;

        ponto.imagem = null;

        await ponto.save();

        eliminarImagem(fotografiaAntiga);

        return res.status(200).json({
            mensagem: 'Fotografia de ponto de interesse removida com sucesso!'
        });

    } catch (error) {
        next(error);
    }
};

// Eliminar imagem do servidor
const eliminarImagem = (caminhoImagem) => {
    deleteImageAsset(caminhoImagem);
    if (!caminhoImagem || !caminhoImagem.startsWith('images/points/')) {
        return;
    }

    const nomeImagem = path.basename(caminhoImagem);

    const caminhoCompleto = path.join(
        __dirname,
        '..',
        'images',
        'points',
        nomeImagem
    );

    if (fs.existsSync(caminhoCompleto)) {
        fs.unlinkSync(caminhoCompleto);
    }
};

module.exports = {
    criarPonto,
    listarPontos,
    listarPontosPublicados,
    editarPonto,
    removerPonto,
    alterarEstado,
    alterarImagem,
    removerImagem
};
