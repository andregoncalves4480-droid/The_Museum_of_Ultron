
const express = require('express');
const router = express.Router();

const {
    obterResumo,
    obterEvolucao,
    obterResumoVisitante
} = require('../controllers/dashboardController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Todas as rotas exigem autenticação
router.use(verificarToken);

// Apenas Administrador e Gestor podem consultar o Dashboard
router.use(verificarTipo('administrador', 'gestor'));

// Resumo geral
router.get('/resumo', obterResumo);

// Evolução das estatísticas
router.get('/evolucao', obterEvolucao);

// Resumo da atividade de um visitante
router.get('/visitante/:sessaoId', obterResumoVisitante);

module.exports = router;
