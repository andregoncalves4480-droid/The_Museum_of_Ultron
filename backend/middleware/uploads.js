const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_FOLDERS = new Set(['profiles', 'points', 'products', 'museum', 'rooms']);
const invalidImage = (message) => Object.assign(new Error(message), { statusCode: 400 });

module.exports = async (req, pasta = 'profiles') => {
    if (!IMAGE_FOLDERS.has(pasta)) {
        throw new Error('Pasta de destino inválida.');
    }

    const imgdata = req.body.base64image;
    if (typeof imgdata !== 'string') {
        throw invalidImage('A imagem enviada é inválida.');
    }

    const imagemCorrespondencia = imgdata.match(/^data:image\/(png|jpeg|webp);base64,/);
    if (!imagemCorrespondencia) {
        throw invalidImage('A imagem deve ser PNG, JPEG ou WebP.');
    }

    const extensao = imagemCorrespondencia[1] === 'jpeg' ? 'jpg' : imagemCorrespondencia[1];
    const base64Data = imgdata.slice(imagemCorrespondencia[0].length);
    if (!base64Data || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64Data) || base64Data.length % 4 !== 0) {
        throw invalidImage('O ficheiro de imagem está corrompido. Escolhe outra imagem.');
    }

    const imageBuffer = Buffer.from(base64Data, 'base64');
    if (imageBuffer.length > MAX_IMAGE_BYTES) {
        throw invalidImage('A imagem não pode ultrapassar 8 MB.');
    }

    const isPng = extensao === 'png' && imageBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = extensao === 'jpg' && imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8 && imageBuffer[2] === 0xff;
    const isWebp = extensao === 'webp' && imageBuffer.toString('ascii', 0, 4) === 'RIFF' && imageBuffer.toString('ascii', 8, 12) === 'WEBP';
    if (!isPng && !isJpeg && !isWebp) {
        throw invalidImage('O conteúdo do ficheiro não corresponde a uma imagem PNG, JPEG ou WebP válida.');
    }

    const imageDirectory = path.join(__dirname, '..', 'images', pasta);
    await fs.mkdir(imageDirectory, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${extensao}`;
    await fs.writeFile(path.join(imageDirectory, filename), imageBuffer, { flag: 'wx' });
    return `images/${pasta}/${filename}`;
};
