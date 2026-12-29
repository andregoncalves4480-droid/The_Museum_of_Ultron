const assert = require('node:assert/strict');
const test = require('node:test');
const bcrypt = require('bcrypt');
const VisitorMessage = require('../models/VisitorMessage');
const VisitorSession = require('../models/VisitorSession');
const {
    DEMO_ACCOUNTS,
    DEMO_DATABASE_NAME,
    DEMO_PASSWORD,
    prepararContasDemonstracao,
    validarConteudoMinimo,
    validarDestinoDemonstracao
} = require('../data/seedDemo');
const seedMuseuContent = require('../data/seedMuseuContent.json');
const {
    enviarMensagemVisitante,
    responderVisitante
} = require('../controllers/visitorMessageController');

const sessionId = '507f1f77bcf86cd799439011';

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

test('as três contas sintéticas usam a password documentada e os perfis certos', async () => {
    const perfis = Object.fromEntries(
        ['administrador', 'gestor', 'utilizador'].map((nome) => [nome, { _id: nome }])
    );
    const contas = await prepararContasDemonstracao(perfis);

    assert.equal(contas.length, 3);
    assert.deepEqual(contas.map((conta) => conta.role), [
        'administrador',
        'gestor',
        'utilizador'
    ]);
    assert.deepEqual(contas.map((conta) => conta.username), [
        'admin-demo',
        'gestor-demo',
        'utilizador-demo'
    ]);
    assert.equal(new Set(DEMO_ACCOUNTS.map((conta) => conta.email)).size, 3);
    for (const conta of contas) {
        assert.equal(await bcrypt.compare(DEMO_PASSWORD, conta.password), true);
    }
});

test('a seed exige confirmação explícita e recusa bases remotas ou fora de museu-demo', () => {
    const uri = `mongodb://127.0.0.1:27017/${DEMO_DATABASE_NAME}`;
    assert.equal(
        validarDestinoDemonstracao(uri, ['--confirmar-base-local-demo']),
        uri
    );
    assert.throws(
        () => validarDestinoDemonstracao(uri, []),
        /confirmar-base-local-demo/
    );
    assert.throws(
        () => validarDestinoDemonstracao(
            'mongodb://db.example.invalid:27017/museu-demo',
            ['--confirmar-base-local-demo']
        ),
        /só aceita a base local/
    );
    assert.throws(
        () => validarDestinoDemonstracao(
            'mongodb://127.0.0.1:27017/museu',
            ['--confirmar-base-local-demo']
        ),
        /só aceita a base local/
    );
});

test('o fixture cumpre os mínimos sem incluir contas exportadas', () => {
    assert.equal(validarConteudoMinimo(), true);
    assert.equal(Object.hasOwn(seedMuseuContent, 'users'), false);
    assert.equal(seedMuseuContent.percursos.length >= 2, true);
});

test('mensagem de visitante é guardada sem emitir dados privados por Socket.IO global', async (t) => {
    t.mock.method(VisitorMessage, 'create', async (dados) => ({ _id: 'msg-1', ...dados }));
    let socketConsultado = false;
    const resposta = criarResposta();
    await enviarMensagemVisitante(
        {
            body: { mensagem: 'Preciso de ajuda.' },
            sessaoVisitante: { id: sessionId },
            app: {
                get: () => { socketConsultado = true; return null; }
            }
        },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(resposta.statusCode, 201);
    assert.equal(resposta.body.dados.mensagem, 'Preciso de ajuda.');
    assert.equal(socketConsultado, false);
});

test('resposta da equipa é guardada para a sessão indicada', async (t) => {
    t.mock.method(VisitorSession, 'findById', async () => ({ _id: sessionId }));
    t.mock.method(VisitorMessage, 'create', async (dados) => ({ _id: 'msg-2', ...dados }));
    const resposta = criarResposta();
    await responderVisitante(
        {
            params: { sessaoId: sessionId },
            body: { mensagem: 'A equipa está disponível.' },
            app: { get: () => assert.fail('A notificação é consultada por REST.') }
        },
        resposta,
        (error) => { throw error; }
    );

    assert.equal(resposta.statusCode, 201);
    assert.equal(resposta.body.dados.sessaoVisitante, sessionId);
    assert.equal(resposta.body.dados.remetente, 'museu');
});
