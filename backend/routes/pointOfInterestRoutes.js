const express = require('express');
const router = express.Router();

const {
    criarPonto,
    listarPontos,
    listarPontosPublicados,
    editarPonto,
    carregarVideoPonto,
    carregarDocumentoPonto,
    consultarDocumentoPontoPublicado,
    consultarDocumentoPonto,
    removerPonto,
    alterarEstado,
    alterarImagem,
    removerImagem
} = require('../controllers/pointOfInterestController');

const {
    consultarQRPointOfInterest,
    gerarQRPointOfInterest,
    renovarQRPointOfInterest,
    consultarPontoQRPointOfInterest
} = require('../controllers/qrPointOfInterestController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Rotas públicas
router.get('/publicadas', listarPontosPublicados);
router.get('/publicadas/:id/documentos/:filename', consultarDocumentoPontoPublicado);
router.get('/qr/:token', consultarPontoQRPointOfInterest);

// Proteger as restantes rotas
router.use(verificarToken);

// Listar pontos de interesse
router.get('/', listarPontos);

// Criar ponto de interesse
router.post(
    '/',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    criarPonto
);

// Editar ponto de interesse
router.patch(
    '/:id',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    editarPonto
);

router.post(
    '/:id/video',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    carregarVideoPonto
);

router.post(
    '/:id/documentos',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    carregarDocumentoPonto
);

router.get(
    '/:id/documentos/:filename',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    consultarDocumentoPonto
);

// Gerar ou renovar QR Code de um ponto
router.get(
    '/:id/qr',
    verificarTipo('administrador', 'gestor'),
    consultarQRPointOfInterest
);

router.post(
    '/:id/qr',
    verificarTipo('administrador', 'gestor'),
    gerarQRPointOfInterest
);

router.post(
    '/:id/qr/renovar',
    verificarTipo('administrador', 'gestor'),
    renovarQRPointOfInterest
);

// Remover ponto de interesse
router.delete(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    removerPonto
);

// Alterar estado de publicação
router.patch(
    '/:id/estado',
    verificarTipo('administrador', 'gestor'),
    alterarEstado
);

// Alterar imagem
router.patch(
    '/:id/foto',
    verificarTipo('administrador', 'gestor'),
    alterarImagem
);

// Remover imagem
router.delete(
    '/:id/foto',
    verificarTipo('administrador', 'gestor'),
    removerImagem
);

module.exports = router;
