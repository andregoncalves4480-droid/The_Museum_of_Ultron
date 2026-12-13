
const express = require('express');
const router = express.Router();

const {
    criarDesafio,
    listarDesafios,
    listarDesafiosPublicados,
    editarDesafio,
    alterarEstado,
    removerDesafio,
    responderDesafio,
    consultarPontuacao
} = require('../controllers/challengeController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');
const verificarSessaoVisitante = require('../middleware/visitorSessionMiddleware');

// Consultar desafios publicados sem autenticação
router.get('/publicados', listarDesafiosPublicados);

// Consultar pontuação da visita
router.get('/pontuacao', verificarSessaoVisitante, consultarPontuacao);

// Responder a um desafio
router.post('/:id/responder', verificarSessaoVisitante, responderDesafio);

// A partir daqui, rotas de backoffice
router.use(verificarToken);

router.get('/', listarDesafios);

router.post(
    '/',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    criarDesafio
);

router.patch(
    '/:id',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    editarDesafio
);

router.patch(
    '/:id/estado',
    verificarTipo('administrador', 'gestor'),
    alterarEstado
);

router.delete(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    removerDesafio
);

module.exports = router;
