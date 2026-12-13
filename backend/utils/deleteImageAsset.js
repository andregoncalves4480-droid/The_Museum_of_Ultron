const ImageAsset = require('../models/ImageAsset');

function deleteImageAsset(imageUrl) {
    const match = typeof imageUrl === 'string'
        ? imageUrl.match(/^\/?api\/media\/([a-f\d]{24})$/i)
        : null;
    if (!match) return;

    ImageAsset.deleteOne({ _id: match[1] }).catch((error) => {
        console.error('Não foi possível remover a imagem da base de dados:', error.message);
    });
}

module.exports = deleteImageAsset;
