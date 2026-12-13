
const express = require('express');
const router = express.Router();

const {
    marcarPontoVisitado,
    consultarProgresso,
    consultarDistincoes,
    verificarConclusaoPercursos
} = require('../controllers/visitorProgressController');

const verificarSessaoVisitante = require('../middleware/visitorSessionMiddleware');

router.use(verificarSessaoVisitante);

router.get('/', consultarProgresso);

router.get('/distincoes', consultarDistincoes);

router.post('/verificar-percursos', verificarConclusaoPercursos);

router.post('/pontos/:pontoId/visitar', marcarPontoVisitado);

module.exports = router;
