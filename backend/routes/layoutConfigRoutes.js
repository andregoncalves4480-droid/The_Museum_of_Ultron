
const express = require('express');
const router = express.Router();

const {
    criarLayout,
    listarLayouts,
    consultarLayoutPublicado,
    editarLayout,
    alterarEstado,
    removerLayout
} = require('../controllers/layoutConfigController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Rota pública
router.get('/ponto/:pontoId', consultarLayoutPublicado);

// Rotas protegidas
router.use(verificarToken);

router.get('/', listarLayouts);

router.post(
    '/',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    criarLayout
);

router.patch(
    '/:id',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    editarLayout
);

router.patch(
    '/:id/estado',
    verificarTipo('administrador', 'gestor'),
    alterarEstado
);

router.delete(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    removerLayout
);

module.exports = router;
