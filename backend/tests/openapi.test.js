const assert = require('node:assert/strict');
const test = require('node:test');
const api = require('../docs/openapi.json');

test('Swagger identifica os dois tipos de token e documenta o login de demonstração', () => {
    assert.equal(api.swagger, '2.0');
    assert.match(api.securityDefinitions.BearerAuth.description, /JWT de colaborador/);
    assert.match(api.securityDefinitions.BearerAuth.description, /token de sessão anónima/);

    const login = api.paths['/auth/login'].post;
    const body = login.parameters.find((parameter) => parameter.in === 'body');
    assert.equal(body.schema.example.username, 'gestor-demo');
    assert.equal(login.responses['200'].schema.$ref, '#/definitions/LoginResponse');
    assert.ok(login.responses['401']);
});

test('conteúdo publicado é público e os fluxos de visita exigem token anónimo', () => {
    const pontos = api.paths['/points-of-interest/publicadas'].get;
    assert.equal(pontos.security, undefined);
    assert.match(pontos.description, /apenas pontos.*publicado/i);
    assert.equal(pontos.responses['200'].schema.$ref, '#/definitions/PublishedPointsResponse');

    const iniciarVisita = api.paths['/visitors/iniciar'].post;
    assert.equal(iniciarVisita.responses['201'].schema.$ref, '#/definitions/VisitTokenResponse');

    const desafio = api.paths['/challenges/{id}/responder'].post;
    assert.deepEqual(desafio.security, [{ BearerAuth: [] }]);
    assert.ok(desafio.responses['409']);
    assert.equal(desafio.responses['201'].schema.$ref, '#/definitions/ChallengeAttemptResponse');

    const progresso = api.paths['/visitor-progress'].get;
    assert.equal(progresso.responses['200'].schema.$ref, '#/definitions/VisitorProgressResponse');
});

test('checkout e atualização de encomenda documentam stock, exemplos e conflitos', () => {
    const checkout = api.paths['/orders/checkout'].post;
    const checkoutBody = checkout.parameters.find((parameter) => parameter.in === 'body');
    assert.deepEqual(checkout.security, [{ BearerAuth: [] }]);
    assert.equal(checkout.responses['201'].schema.$ref, '#/definitions/OrderMutationResponse');
    assert.ok(checkoutBody.schema.example.produtos[0].quantidade >= 1);
    assert.match(checkout.responses['400'].description, /stock disponível/);
    assert.ok(checkout.responses['201'].examples['application/json']);

    const estado = api.paths['/orders/{id}/estado'].patch;
    assert.ok(estado.responses['409']);
    assert.deepEqual(
        estado.parameters.find((parameter) => parameter.in === 'body').schema.properties.estado.enum,
        ['em_preparacao', 'pronto', 'concluido', 'cancelado']
    );
});

test('a satisfação tem limites e resposta documentados', () => {
    const satisfaction = api.paths['/satisfaction'].post;
    const body = satisfaction.parameters.find((parameter) => parameter.in === 'body');
    assert.equal(satisfaction.responses['201'].schema.$ref, '#/definitions/SatisfactionCreateResponse');
    assert.equal(body.schema.properties.avaliacaoGeral.minimum, 1);
    assert.equal(body.schema.properties.avaliacaoGeral.maximum, 5);
    assert.ok(satisfaction.responses['409']);
});

test('a paginação descreve limites coerentes para os pedidos', () => {
    const parametros = api.paths['/points-of-interest/publicadas'].get.parameters;
    assert.equal(parametros.find((parameter) => parameter.name === 'pagina').minimum, 1);
    assert.equal(parametros.find((parameter) => parameter.name === 'limite').maximum, 100);
});

test('a loja documenta todos os filtros, a ordenação e as categorias devolvidas', () => {
    const loja = api.paths['/products/publicados'].get;
    const parametros = Object.fromEntries(loja.parameters.map((parameter) => [parameter.name, parameter]));

    assert.equal(loja.security, undefined);
    assert.equal(parametros.ordem.default, 'asc');
    assert.deepEqual(parametros.ordenarPor.enum, ['nome', 'preco', 'data']);
    assert.ok(parametros.pesquisa);
    assert.ok(parametros.categoria);
    assert.equal(parametros.precoMin.minimum, 0);
    assert.equal(parametros.precoMax.minimum, 0);
    assert.equal(loja.responses['200'].schema.$ref, '#/definitions/PublishedProductsResponse');
    assert.equal(api.definitions.PublishedProductsResponse.properties.categorias.items.type, 'string');
    assert.equal(api.definitions.PublishedProductsResponse.properties.produtos.items.properties.stock.type, 'integer');
});

test('as rotas de mensagens documentam os eventos Socket.IO com acesso limitado', () => {
    assert.match(api.paths['/messages/visitante'].post.description, /Socket\.IO chat:message/);
    assert.match(api.paths['/messages/conversas/{sessaoId}'].post.description, /sala privada da sessão/);
});
