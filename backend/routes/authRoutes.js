
const express = require('express');
const router = express.Router();

const {
    register,
    confirmRegistrationEmail,
    login,
    logout,
    sendPasswordReset,
    resetPassword
} = require('../controllers/authController');
const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');
const { gerarQRLogin, validarQRLogin } = require('../controllers/qrLoginController');
// Registar utilizador
router.post('/register', register);
router.post('/confirm-registration', (req, res, next) => {
    confirmRegistrationEmail(req, res).catch(next);
});

// Iniciar sessão
router.post('/login', login);
router.post('/forgot-password', (req, res, next) => sendPasswordReset(req, res).catch(next));
router.post('/reset-password', (req, res, next) => resetPassword(req, res).catch(next));

// Terminar sessão
router.post('/logout', verificarToken, logout);

// Gerar QR Code para iniciar sessão noutro dispositivo
router.post('/qr-login/gerar', verificarToken, gerarQRLogin);

// Validar QR Code e iniciar sessão noutro dispositivo
router.post('/qr-login/validar', validarQRLogin);

// Obter dados do utilizador autenticado para evitar que o utilizador tenha de fazer login novamente ao atualizar a página
router.get('/me', verificarToken, (req, res) => {
    res.status(200).json({
        mensagem: 'Utilizador autenticado com sucesso!',
        utilizador: req.utilizador
    });
});

router.get('/admin', verificarToken, verificarTipo('administrador'), (req, res) => {
    res.status(200).json({
        mensagem: 'Bem-vindo à área de administração!',
        utilizador: req.utilizador
    });
});
module.exports = router;
