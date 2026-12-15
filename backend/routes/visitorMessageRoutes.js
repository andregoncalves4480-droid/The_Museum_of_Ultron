
const express = require('express');
const router = express.Router();

const {
    enviarMensagemVisitante,
    consultarMensagensVisitante,
    listarConversas,
    consultarConversa,
    responderVisitante,
    marcarMensagensLidas
} = require('../controllers/visitorMessageController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');
const verificarSessaoVisitante = require('../middleware/visitorSessionMiddleware');

// Rotas do visitante
router.post(
    '/visitante',
    verificarSessaoVisitante,
    enviarMensagemVisitante
);

router.get(
    '/visitante',
    verificarSessaoVisitante,
    consultarMensagensVisitante
);

// Rotas do Backoffice
router.use(verificarToken);
router.use(verificarTipo('administrador', 'gestor', 'utilizador'));

router.get('/conversas', listarConversas);

router.get('/conversas/:sessaoId', consultarConversa);

router.post('/conversas/:sessaoId', responderVisitante);

router.patch(
    '/conversas/:sessaoId/lidas',
    marcarMensagensLidas
);

module.exports = router;
