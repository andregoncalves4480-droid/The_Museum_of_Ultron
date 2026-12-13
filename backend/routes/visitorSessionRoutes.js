const express = require('express');
const router = express.Router();
const verificarSessaoVisitante = require('../middleware/visitorSessionMiddleware');
const {
    iniciarVisita,
    terminarVisita
} = require('../controllers/visitorSessionController');

// Iniciar visita ao museu
router.post('/iniciar', iniciarVisita);

// Consultar sessão atual do visitante
router.get('/me', verificarSessaoVisitante, (req, res) => {
    res.status(200).json({
        mensagem: 'Sessão de visitante válida!',
        sessao: req.sessaoVisitante
    });
});

// Terminar visita ao museu
router.post('/terminar', verificarSessaoVisitante, terminarVisita);

module.exports = router;