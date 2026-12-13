
const express = require('express');
const router = express.Router();

const {
    criarPercurso,
    listarPercursos,
    listarPercursosPublicados,
    consultarPercursoPublicado,
    editarPercurso,
    alterarEstado,
    removerPercurso
} = require('../controllers/percursoController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Rotas públicas
router.get('/publicados', listarPercursosPublicados);
router.get('/publicados/:id', consultarPercursoPublicado);

// Rotas protegidas
router.use(verificarToken);

router.get('/', listarPercursos);

router.post(
    '/',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    criarPercurso
);

router.patch(
    '/:id',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    editarPercurso
);

router.patch(
    '/:id/estado',
    verificarTipo('administrador', 'gestor'),
    alterarEstado
);

router.delete(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    removerPercurso
);

module.exports = router;
