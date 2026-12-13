const express = require('express');
const router = express.Router();

const {
    consultarConfiguracao,
    atualizarConfiguracao
} = require('../controllers/museumConfigController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Consultar configuração do museu
router.get('/', consultarConfiguracao);

// Atualizar configuração (apenas administrador)
router.put(
    '/',
    verificarToken,
    verificarTipo('administrador'),
    atualizarConfiguracao
);

module.exports = router;
