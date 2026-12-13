
const express = require('express');
const router = express.Router();

const {
    criarSala,
    listarSalas,
    editarSala,
    alterarPublicacao,
    eliminarSala
} = require('../controllers/roomController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Consultar salas publicadas (visitantes)
router.get('/publicadas', async (req, res) => {
    try {
        const Room = require('../models/Room');

        const salas = await Room.find({
            estadoPublicacao: 'publicado'
        }).sort({
            createdAt: -1
        });

        res.status(200).json({
            quantidade: salas.length,
            salas
        });

    } catch (error) {
        res.status(500).json({
            mensagem: 'Erro ao consultar salas publicadas.'
        });
    }
});

// Proteger as restantes rotas
router.use(verificarToken);

// Consultar todas as salas (backoffice)
router.get('/', listarSalas);

// Criar sala
router.post(
    '/',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    criarSala
);

// Editar sala
router.patch(
    '/:id',
    verificarTipo('administrador', 'gestor', 'utilizador'),
    editarSala
);

// Publicar ou retirar de publicação
router.patch(
    '/:id/publicacao',
    verificarTipo('administrador', 'gestor'),
    alterarPublicacao
);

// Eliminar sala
router.delete(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    eliminarSala
);

module.exports = router;
