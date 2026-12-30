const assert = require('node:assert/strict');
const test = require('node:test');

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const VisitorSession = require('../models/VisitorSession');
const socketAuthMiddleware = require('../middleware/socketAuthMiddleware');

function criarSocket(token) {
    return { handshake: { auth: { token } }, data: {} };
}

test('Socket.IO autentica uma sessão anónima e guarda apenas a sua identidade', async (t) => {
    const sessaoId = '507f1f77bcf86cd799439011';
    const erroJwt = new Error('not a JWT');
    erroJwt.name = 'JsonWebTokenError';
    t.mock.method(jwt, 'verify', () => { throw erroJwt; });
    t.mock.method(VisitorSession, 'findOneAndUpdate', async (filtro) => {
        assert.equal(filtro.ativa, true);
        assert.equal(filtro.expiresAt.$gt instanceof Date, true);
        return { _id: sessaoId };
    });

    const socket = criarSocket('visitor-secret');
    let erroRecebido;
    await socketAuthMiddleware(socket, (error) => { erroRecebido = error; });

    assert.equal(erroRecebido, undefined);
    assert.deepEqual(socket.data.identidade, { tipo: 'visitante', sessaoId });
});

test('Socket.IO permite aos três perfis de equipa usar o chat', async (t) => {
    const userId = '507f1f77bcf86cd799439011';
    t.mock.method(jwt, 'verify', () => ({ id: userId }));
    t.mock.method(RevokedToken, 'findOne', async () => null);
    t.mock.method(User, 'findById', () => ({
        populate: async () => ({
            _id: userId,
            nome: 'Colaborador',
            estado: 'ativo',
            role: { nome: 'utilizador' }
        })
    }));

    const socket = criarSocket('staff-jwt');
    let erroRecebido;
    await socketAuthMiddleware(socket, (error) => { erroRecebido = error; });

    assert.equal(erroRecebido, undefined);
    assert.deepEqual(socket.data.identidade, {
        tipo: 'colaborador',
        id: userId,
        nome: 'Colaborador',
        role: 'utilizador'
    });
});

test('Socket.IO recusa uma sessão de visitante expirada ou inexistente', async (t) => {
    const erroJwt = new Error('not a JWT');
    erroJwt.name = 'JsonWebTokenError';
    t.mock.method(jwt, 'verify', () => { throw erroJwt; });
    t.mock.method(VisitorSession, 'findOneAndUpdate', async () => null);

    let erroRecebido;
    await socketAuthMiddleware(criarSocket('visitor-secret'), (error) => {
        erroRecebido = error;
    });

    assert.match(erroRecebido.message, /visitante inválida ou expirada/i);
});
