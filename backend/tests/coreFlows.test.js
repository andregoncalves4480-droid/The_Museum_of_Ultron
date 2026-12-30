const assert = require('node:assert/strict');
const test = require('node:test');

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Challenge = require('../models/Challenge');
const ChallengeAttempt = require('../models/ChallengeAttempt');
const PointOfInterest = require('../models/PointOfInterest');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Room = require('../models/Room');
const QRPointOfInterest = require('../models/QRPointOfInterest');
const { login } = require('../controllers/authController');
const { responderDesafio } = require('../controllers/challengeController');
const { finalizarCompra } = require('../controllers/orderController');
const { alterarEstadoEncomenda } = require('../controllers/orderController');
const { listarSalas } = require('../controllers/roomController');
const { consultarPontoQRPointOfInterest } = require('../controllers/qrPointOfInterestController');
const { listarProdutosPublicados } = require('../controllers/productController');
const verificarTipo = require('../middleware/roleMiddleware');

const id = '507f1f77bcf86cd799439011';

function criarResposta() {
    return {
        statusCode: 200,
        body: null,
        status(codigo) {
            this.statusCode = codigo;
            return this;
        },
        json(dados) {
            this.body = dados;
            return this;
        }
    };
}

test('login aceita username e valida a password antes de emitir JWT', async (t) => {
    const utilizador = {
        _id: id,
        nome: 'Gestor',
        username: 'gestor',
        email: 'gestor@museu.pt',
        estado: 'ativo',
        role: { nome: 'gestor' },
        password: 'hash'
    };
    let filtro;

    t.mock.method(User, 'findOne', (consulta) => {
        filtro = consulta;
        return { populate: async () => utilizador };
    });
    t.mock.method(bcrypt, 'compare', async () => true);
    t.mock.method(jwt, 'sign', () => 'jwt-demo');

    const resposta = criarResposta();
    await login(
        { body: { username: 'gestor', password: 'secret' } },
        resposta
    );

    assert.deepEqual(filtro.$or, [
        { email: 'gestor' },
        { username: 'gestor' }
    ]);
    assert.equal(resposta.statusCode, 200);
    assert.equal(resposta.body.token, 'jwt-demo');
    assert.equal(resposta.body.utilizador.role, 'gestor');
});

test('middleware de perfil bloqueia quem não tem a permissão necessária', () => {
    const resposta = criarResposta();
    let continuou = false;

    verificarTipo('administrador')(
        { utilizador: { role: 'utilizador' } },
        resposta,
        () => { continuou = true; }
    );

    assert.equal(resposta.statusCode, 403);
    assert.equal(continuou, false);
});

test('colaborador pode entrar na rota de edição, mas não na rota de publicação', () => {
    let podeEditar = false;
    let podePublicar = false;
    const utilizador = { role: 'utilizador' };

    verificarTipo('administrador', 'gestor', 'utilizador')(
        { utilizador }, criarResposta(), () => { podeEditar = true; }
    );
    verificarTipo('administrador', 'gestor')(
        { utilizador }, criarResposta(), () => { podePublicar = true; }
    );

    assert.equal(podeEditar, true);
    assert.equal(podePublicar, false);
});

test('colaborador só lista salas publicadas e os próprios rascunhos', async (t) => {
    let filtroSalas;
    const consulta = {
        sort() { return this; },
        skip() { return this; },
        limit: async () => []
    };
    t.mock.method(Room, 'find', (filtro) => {
        filtroSalas = filtro;
        return consulta;
    });
    t.mock.method(Room, 'countDocuments', async () => 0);

    const resposta = criarResposta();
    await listarSalas(
        { query: {}, utilizador: { id, role: 'utilizador' } },
        resposta,
        (error) => { throw error; }
    );

    assert.deepEqual(filtroSalas.$or, [
        { estadoPublicacao: 'publicado' },
        { estadoPublicacao: 'rascunho', criadoPor: id }
    ]);
    assert.equal(Room.schema.path('estadoPublicacao').defaultValue, 'rascunho');
});

test('ponto em rascunho não é apresentado pela rota pública de QR', async (t) => {
    t.mock.method(QRPointOfInterest, 'findOne', () => ({
        populate: async () => ({
            ponto: { estadoPublicacao: 'rascunho' }
        })
    }));

    const resposta = criarResposta();
    await consultarPontoQRPointOfInterest(
        { params: { token: 'qr-token' } },
        resposta
    );

    assert.equal(resposta.statusCode, 403);
    assert.match(resposta.body.mensagem, /ainda não está disponível/i);
});

test('ponto publicado é devolvido pela rota pública de QR', async (t) => {
    const ponto = { _id: id, titulo: 'Ponto de demonstração', estadoPublicacao: 'publicado' };
    t.mock.method(QRPointOfInterest, 'findOne', () => ({
        populate: async () => ({ ponto })
    }));

    const resposta = criarResposta();
    await consultarPontoQRPointOfInterest(
        { params: { token: 'qr-token' } },
        resposta
    );

    assert.equal(resposta.statusCode, 200);
    assert.equal(resposta.body.ponto, ponto);
});

test('a loja pública aplica pesquisa, categoria, preço, ordenação e paginação', async (t) => {
    let filtroProdutos;
    let filtroContagem;
    let campoCategorias;
    let filtroCategorias;
    let ordenacao;
    let salto;
    let limite;
    const produtos = [{ _id: id, nome: 'Postal especial', preco: 4.5 }];
    const consulta = {
        select() { return this; },
        sort(valor) { ordenacao = valor; return this; },
        skip(valor) { salto = valor; return this; },
        limit(valor) { limite = valor; return Promise.resolve(produtos); }
    };

    t.mock.method(Product, 'find', (filtro) => {
        filtroProdutos = filtro;
        return consulta;
    });
    t.mock.method(Product, 'countDocuments', async (filtro) => {
        filtroContagem = filtro;
        return 13;
    });
    t.mock.method(Product, 'distinct', async (campo, filtro) => {
        campoCategorias = campo;
        filtroCategorias = filtro;
        return ['papelaria', 'arte'];
    });

    const resposta = criarResposta();
    await listarProdutosPublicados({
        query: {
            pagina: '2',
            limite: '12',
            pesquisa: 'Postal + especial',
            categoria: ' Arte ',
            precoMin: '2',
            precoMax: '10',
            ordenarPor: 'preco',
            ordem: 'desc'
        }
    }, resposta, (error) => { throw error; });

    assert.equal(filtroProdutos.estadoPublicacao, 'publicado');
    assert.equal(filtroProdutos.categoria, 'arte');
    assert.equal(filtroProdutos.nome.$regex, 'Postal \\+ especial');
    assert.equal(filtroProdutos.nome.$options, 'i');
    assert.deepEqual(filtroProdutos.preco, { $gte: 2, $lte: 10 });
    assert.deepEqual(filtroContagem, filtroProdutos);
    assert.equal(campoCategorias, 'categoria');
    assert.deepEqual(filtroCategorias, { estadoPublicacao: 'publicado' });
    assert.deepEqual(ordenacao, { preco: -1 });
    assert.equal(salto, 12);
    assert.equal(limite, 12);
    assert.equal(resposta.body.total, 13);
    assert.equal(resposta.body.totalPaginas, 2);
    assert.deepEqual(resposta.body.categorias, ['arte', 'papelaria']);
    assert.deepEqual(resposta.body.produtos, produtos);
});

test('a loja pública rejeita um preço mínimo superior ao máximo', async (t) => {
    let consultaExecutada = false;
    t.mock.method(Product, 'find', () => {
        consultaExecutada = true;
        return [];
    });

    const resposta = criarResposta();
    await listarProdutosPublicados({ query: { precoMin: '10', precoMax: '2' } }, resposta);

    assert.equal(resposta.statusCode, 400);
    assert.match(resposta.body.mensagem, /mínimo não pode ser superior/i);
    assert.equal(consultaExecutada, false);
});

test('uma resposta repetida a um desafio não cria nova tentativa', async (t) => {
    const tentativaExistente = { correta: true, pontosObtidos: 5 };
    let tentativaCriada = false;

    t.mock.method(Challenge, 'findOne', async () => ({
        _id: id,
        pontoInteresse: id,
        opcoes: ['A', 'B'],
        respostaCorreta: 0,
        pontos: 5,
        estadoPublicacao: 'publicado'
    }));
    t.mock.method(PointOfInterest, 'findById', async () => ({
        estadoPublicacao: 'publicado'
    }));
    t.mock.method(ChallengeAttempt, 'findOne', async () => tentativaExistente);
    t.mock.method(ChallengeAttempt, 'create', async () => {
        tentativaCriada = true;
    });

    const resposta = criarResposta();
    await responderDesafio(
        {
            params: { id },
            body: { respostaEscolhida: 0 },
            sessaoVisitante: { id }
        },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(resposta.statusCode, 409);
    assert.equal(resposta.body.pontosObtidos, 5);
    assert.equal(tentativaCriada, false);
});

test('checkout rejeita email inválido antes de aceder ao stock', async (t) => {
    let stockConsultado = false;
    t.mock.method(Product, 'findOneAndUpdate', async () => {
        stockConsultado = true;
        return null;
    });

    const resposta = criarResposta();
    await finalizarCompra(
        {
            body: {
                nome: 'Visitante',
                email: 'email-invalido',
                produtos: [{ produto: id, quantidade: 1 }]
            },
            sessaoVisitante: { id },
            app: { get: () => null }
        },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(resposta.statusCode, 400);
    assert.equal(stockConsultado, false);
});

test('checkout reserva stock apenas quando a quantidade pedida está disponível', async (t) => {
    let filtroStock;
    t.mock.method(Product, 'findOneAndUpdate', async (filtro) => {
        filtroStock = filtro.stock;
        return null;
    });

    const resposta = criarResposta();
    await finalizarCompra(
        {
            body: {
                nome: 'Visitante',
                email: 'visitante@example.pt',
                produtos: [{ produto: id, quantidade: 3 }]
            },
            sessaoVisitante: { id },
            app: { get: () => null }
        },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(filtroStock.$gte, 3);
    assert.equal(resposta.statusCode, 400);
    assert.match(resposta.body.mensagem, /stock insuficiente/i);
});

test('checkout válido calcula o preço no servidor e cria uma encomenda', async (t) => {
    const produto = { _id: id, nome: 'Postal de demonstração', preco: 2.5 };
    let dadosEncomenda;
    t.mock.method(Product, 'findOneAndUpdate', async () => produto);
    t.mock.method(Order, 'create', async (dados) => {
        dadosEncomenda = dados;
        return { ...dados, _id: 'encomenda-demo' };
    });

    const resposta = criarResposta();
    await finalizarCompra(
        {
            body: {
                nome: 'Visitante',
                email: 'visitante@example.invalid',
                produtos: [{ produto: id, quantidade: 2 }]
            },
            sessaoVisitante: { id },
            app: { get: () => null }
        },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(resposta.statusCode, 201);
    assert.equal(dadosEncomenda.total, 5);
    assert.equal(dadosEncomenda.produtos[0].precoUnitario, 2.5);
    assert.equal(dadosEncomenda.produtos[0].quantidade, 2);
    assert.equal(dadosEncomenda.estado, 'pago');
});

test('encomenda em preparação pode passar a pronta', async (t) => {
    const encomenda = {
        _id: id,
        sessaoVisitante: { toString: () => id },
        estado: 'em_preparacao',
        produtos: []
    };
    const atualizada = { ...encomenda, estado: 'pronto' };
    t.mock.method(Order, 'findById', async () => encomenda);
    t.mock.method(Order, 'findOneAndUpdate', async () => atualizada);

    const resposta = criarResposta();
    await alterarEstadoEncomenda(
        { params: { id }, body: { estado: 'pronto' }, app: { get: () => null } },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(resposta.statusCode, 200);
    assert.equal(resposta.body.encomenda.estado, 'pronto');
});
