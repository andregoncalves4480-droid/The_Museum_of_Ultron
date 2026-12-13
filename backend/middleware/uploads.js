
const fs = require('fs');
const path = require('path');

module.exports = async (req, pasta = 'profiles') => {
    if (!['profiles', 'points', 'products', 'museum', 'rooms'].includes(pasta)) {
        throw new Error('Pasta de destino inválida.');
    }

    const imgdata = req.body.base64image;

    if (typeof imgdata !== 'string') {
        throw new Error('A imagem enviada é inválida.');
    }

    const imagemCorrespondencia = imgdata.match(
        /^data:image\/(png|jpeg|webp);base64,/
    );

    if (!imagemCorrespondencia) {
        throw new Error('A imagem deve ser PNG, JPEG ou WebP.');
    }

    const extensao = imagemCorrespondencia[1] === 'jpeg'
        ? 'jpg'
        : imagemCorrespondencia[1];
    const nomeImagem = `${Date.now()}-${Math.random()
        .toString(16)
        .slice(2)}.${extensao}`;
    const caminhoRelativo = `images/${pasta}/${nomeImagem}`;
    const caminhoCompleto = path.join(__dirname, '..', caminhoRelativo);
    const base64Data = imgdata.slice(imagemCorrespondencia[0].length);

    fs.mkdirSync(path.dirname(caminhoCompleto), { recursive: true });

    fs.writeFileSync(caminhoCompleto, base64Data, {
        encoding: 'base64'
    });

    return caminhoRelativo;
};
