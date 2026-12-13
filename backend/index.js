
require('dotenv').config();

const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const socketAuthMiddleware = require('./middleware/socketAuthMiddleware');

const mountRoutes = require('./routes');

// Inicializar Express
const app = express();
const server = http.createServer(app);

const allowedOrigins = (process.env.FRONTEND_URL || '*')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;
    if (allowedOrigins.includes('*') || (requestOrigin && allowedOrigins.includes(requestOrigin))) {
        res.setHeader('Access-Control-Allow-Origin', allowedOrigins.includes('*') ? '*' : requestOrigin);
    }
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

// Configurar Socket.IO
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
    }
});

// Autenticar ligações Socket.IO
io.use(socketAuthMiddleware);

// Gerir ligações Socket.IO
io.on('connection', (socket) => {
    const utilizador = socket.data.utilizador;

    // Adicionar administrador ou gestor à sala privada
    socket.join('backoffice');

    console.log(
        `Socket ligado: ${utilizador.nome} (${utilizador.role})`
    );

    socket.on('disconnect', () => {
        console.log(
            `Socket desligado: ${utilizador.nome}`
        );
    });
});

// Middlewares
// Images arrive as base64; 12 MB allows an 8 MB image plus JSON encoding.
app.use(express.json({ limit: '12mb' }));

app.use(express.urlencoded({
    limit: '12mb',
    extended: true
}));

// Disponibilizar imagens
app.use('/images', express.static(path.join(__dirname, 'images')));

// Registar endpoints por área funcional.
mountRoutes(app);

// Manter os erros da API em JSON, incluindo pedidos demasiado grandes.
app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    const status = error.statusCode || error.status || 500;
    if (status >= 500) console.error('Erro não tratado na API:', error);

    const mensagem = status === 413
        ? 'O pedido é demasiado grande. As imagens devem ter no máximo 8 MB.'
        : status >= 500
            ? 'Ocorreu um erro interno. Tenta novamente.'
            : error.message;

    return res.status(status).json({ mensagem });
});

// Disponibilizar Socket.IO nas rotas
app.set('io', io);

// Documentação OpenAPI para explorar os contratos da API.
app.get('/api-docs/openapi.json', (req, res) => {
    res.sendFile(path.join(__dirname, 'docs', 'openapi.json'));
});

app.get('/api-docs', (req, res) => {
    res.type('html').send(
        '<!doctype html><html lang="pt-PT"><meta charset="utf-8">' +
        '<title>API do Museu — OpenAPI</title><h1>API do Museu</h1>' +
        '<p><a href="/api-docs/openapi.json">Abrir especificação OpenAPI 3.0</a></p>' +
        '</html>'
    );
});

// Rota inicial
app.get('/', (req, res) => {
    res.json({
        mensagem: 'API do Museu a funcionar!',
        estado: 'online'
    });
});

app.get('/health', (req, res) => {
    res.json({ estado: 'online' });
});

// Porta do servidor
const PORT = process.env.PORT || 3000;

// Iniciar servidor
const startServer = async () => {
    try {
        await connectDB();

        server.listen(PORT, () => {
            console.log(`Servidor iniciado em http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Erro ao iniciar o servidor:', error.message);
        process.exit(1);
    }
};

startServer();
