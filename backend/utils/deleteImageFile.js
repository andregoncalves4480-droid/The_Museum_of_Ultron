const fs = require('fs');
const path = require('path');

function deleteImageFile(imageUrl) {
    const match = typeof imageUrl === 'string'
        ? imageUrl.match(/^\/?images\/(profiles|points|products|museum|rooms)\/([A-Za-z0-9_-]+\.(?:png|jpg|webp))$/i)
        : null;
    if (!match) return;

    const imagePath = path.join(__dirname, '..', 'images', match[1], match[2]);
    fs.promises.unlink(imagePath).catch((error) => {
        if (error.code !== 'ENOENT') {
            console.error('Não foi possível remover a imagem do disco:', error.message);
        }
    });
}

module.exports = deleteImageFile;
