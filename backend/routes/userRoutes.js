
const express = require('express');
const router = express.Router();

const {
    consultarPerfil,
    alterarNome,
    alterarEmail,
    alterarPassword,
    alterarFotoPerfil,
    removerFotoPerfil,
    confirmarEmail
} = require('../controllers/userController');

const verificarToken = require('../middleware/authMiddleware');

router.post('/confirm-email', (req, res, next) => confirmarEmail(req, res).catch(next));

// Proteger todas as rotas
router.use(verificarToken);

// Consultar o próprio perfil
router.get('/me', consultarPerfil);

router.patch('/me', alterarNome);

router.patch('/me/email', alterarEmail);

router.patch('/me/password', alterarPassword);

router.patch('/me/foto-perfil', alterarFotoPerfil);

router.delete('/me/foto-perfil', removerFotoPerfil);

module.exports = router;
