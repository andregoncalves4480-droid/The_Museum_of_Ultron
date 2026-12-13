
const express = require('express');
const router = express.Router();

const {
    criarProduto,
    listarProdutos,
    listarProdutosPublicados,
    consultarProduto,
    editarProduto,
    alterarPublicacao,
    removerProduto
} = require('../controllers/productController');

const verificarToken = require('../middleware/authMiddleware');
const verificarTipo = require('../middleware/roleMiddleware');

// Loja pública
router.get('/publicados', listarProdutosPublicados);

// Backoffice
router.use(verificarToken);

router.get(
    '/',
    verificarTipo('administrador', 'gestor'),
    listarProdutos
);

router.post(
    '/',
    verificarTipo('administrador', 'gestor'),
    criarProduto
);

router.get(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    consultarProduto
);

router.patch(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    editarProduto
);

router.patch(
    '/:id/publicacao',
    verificarTipo('administrador', 'gestor'),
    alterarPublicacao
);

router.delete(
    '/:id',
    verificarTipo('administrador', 'gestor'),
    removerProduto
);

module.exports = router;
