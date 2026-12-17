
const express = require('express');
const router = express.Router();

const {
    listarUtilizadores,
    listarPendentes,
    aprovarUtilizador,
    rejeitarUtilizador,
    reverUtilizador,
    alterarPerfil,
    desativarUtilizador,
    reativarUtilizador,
    eliminarUtilizador,
    criarUtilizador
} = require('../controllers/adminController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Proteger todas as rotas com autenticação e perfil de administrador
router.use(verificarToken);
router.use(verificarTipo('administrador'));

// Listar todos os utilizadores
router.get('/users', listarUtilizadores);

// Listar utilizadores pendentes
router.get('/users/pendentes', listarPendentes);

// Aprovar utilizador
router.patch('/users/:id/aprovar', aprovarUtilizador);

// Rejeitar utilizador
router.patch('/users/:id/rejeitar', rejeitarUtilizador);

// Rever utilizador
router.patch('/users/:id/rever', reverUtilizador);

// Alterar perfil
router.patch('/users/:id/role', alterarPerfil);

router.patch('/users/:id/desativar', desativarUtilizador);

router.patch('/users/:id/reativar', reativarUtilizador);

router.delete('/users/:id', eliminarUtilizador);

router.post('/users', criarUtilizador);

module.exports = router;
