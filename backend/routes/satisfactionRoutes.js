const express = require('express');
const router = express.Router();

const {
    criarAvaliacao,
    consultarMinhaAvaliacao,
    listarAvaliacoes,
    consultarIndicadores
} = require('../controllers/satisfactionController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');
const verificarSessaoVisitante = require('../middleware/visitorSessionMiddleware');

// Rotas do visitante
router.post(
    '/',
    verificarSessaoVisitante,
    criarAvaliacao
);

router.get(
    '/minha',
    verificarSessaoVisitante,
    consultarMinhaAvaliacao
);

// Rotas do Backoffice
router.use(verificarToken);
router.use(verificarTipo('administrador', 'gestor'));

router.get('/', listarAvaliacoes);
router.get('/indicadores', consultarIndicadores);

module.exports = router;
