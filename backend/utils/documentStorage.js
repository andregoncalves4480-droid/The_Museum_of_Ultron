const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

const MAX_PDF_BYTES = 7 * 1024 * 1024;
const DOCUMENT_DIRECTORY = path.join(__dirname, '..', 'documents', 'points');
const STORED_DOCUMENT_PATTERN = /^\/documents\/points\/([A-Za-z0-9_-]+\.pdf)$/i;

function parsePdfDataUrl(value) {
    if (typeof value !== 'string') {
        throw Object.assign(new Error('O documento PDF enviado é inválido.'), { statusCode: 400 });
    }

    const match = value.match(/^data:application\/pdf;base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!match || match[1].length % 4 !== 0) {
        throw Object.assign(new Error('Envia um ficheiro PDF válido.'), { statusCode: 400 });
    }

    const data = Buffer.from(match[1], 'base64');
    if (!data.length || data.length > MAX_PDF_BYTES) {
        throw Object.assign(new Error('Cada PDF pode ter no máximo 7 MB.'), { statusCode: 413 });
    }

    if (
        data.subarray(0, 5).toString('ascii') !== '%PDF-' ||
        data.toString('latin1').lastIndexOf('%%EOF') < 0
    ) {
        throw Object.assign(new Error('O conteúdo do ficheiro não corresponde a um PDF válido.'), { statusCode: 400 });
    }

    return data;
}

async function storePointPdf(dataUrl, originalName = 'documento.pdf') {
    const data = parsePdfDataUrl(dataUrl);
    const safeName = String(originalName)
        .replace(/\.pdf$/i, '')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 40) || 'documento';
    const filename = `${safeName}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.pdf`;

    await fs.mkdir(DOCUMENT_DIRECTORY, { recursive: true });
    await fs.writeFile(path.join(DOCUMENT_DIRECTORY, filename), data, { flag: 'wx' });
    return `/documents/points/${filename}`;
}

async function deletePointPdf(documentUrl) {
    const match = typeof documentUrl === 'string'
        ? documentUrl.match(STORED_DOCUMENT_PATTERN)
        : null;
    if (!match) return;

    await fs.unlink(path.join(DOCUMENT_DIRECTORY, match[1])).catch((error) => {
        if (error.code !== 'ENOENT') {
            console.error('Não foi possível remover o documento PDF:', error.message);
        }
    });
}

function isStoredPointPdf(documentUrl) {
    return typeof documentUrl === 'string' && STORED_DOCUMENT_PATTERN.test(documentUrl);
}

module.exports = {
    storePointPdf,
    deletePointPdf,
    isStoredPointPdf,
    MAX_PDF_BYTES
};
