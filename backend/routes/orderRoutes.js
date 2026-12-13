
const express = require('express');
const router = express.Router();

const {
    finalizarCompra,
    minhasEncomendas,
    listarEncomendas,
    consultarEncomenda,
    alterarEstadoEncomenda
} = require('../controllers/orderController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');
const verificarSessaoVisitante = require('../middleware/visitorSessionMiddleware');

// Rotas do visitante
router.post(
    '/checkout',
    verificarSessaoVisitante,
    finalizarCompra
);

router.get(
    '/minhas',
    verificarSessaoVisitante,
    minhasEncomendas
);

// Rotas do backoffice
router.use(verificarToken);

router.get(
    '/',
    verificarTipo('administrador', 'gestor'),
    listarEncomendas
);

router.get(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    consultarEncomenda
);

router.patch(
    '/:id/estado',
    verificarTipo('administrador', 'gestor'),
    alterarEstadoEncomenda
);

module.exports = router;
