const mongoose = require('mongoose');
const ImageAsset = require('../models/ImageAsset');

const consultarImagem = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ mensagem: 'Imagem não encontrada.' });
        }

        const imagem = await ImageAsset.findById(req.params.id).lean();
        if (!imagem) {
            return res.status(404).json({ mensagem: 'Imagem não encontrada.' });
        }

        res.set({
            'Content-Type': imagem.contentType,
            'Cache-Control': 'public, max-age=86400, immutable',
            'X-Content-Type-Options': 'nosniff'
        });
        return res.send(Buffer.from(imagem.dataBase64, 'base64'));
    } catch (error) {
        return next(error);
    }
};

module.exports = { consultarImagem };
