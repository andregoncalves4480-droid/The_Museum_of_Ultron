const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Transform, pipeline } = require('stream');
const { promisify } = require('util');

const pipelineAsync = promisify(pipeline);
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const VIDEO_TYPES = new Map([
    ['video/mp4', 'mp4'],
    ['video/webm', 'webm'],
    ['video/ogg', 'ogv'],
    ['video/quicktime', 'mov']
]);
const VIDEO_DIRECTORY = path.join(__dirname, '..', 'videos');

function validVideoHeader(buffer, contentType) {
    if (contentType === 'video/mp4' || contentType === 'video/quicktime') {
        return buffer.length >= 8 && buffer.toString('ascii', 4, 8) === 'ftyp';
    }
    if (contentType === 'video/webm') {
        return buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    }
    if (contentType === 'video/ogg') {
        return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS';
    }
    return false;
}

async function storeVideoStream(readable, { contentType, filename }) {
    const extension = VIDEO_TYPES.get(contentType);
    if (!extension) {
        throw Object.assign(new Error('O formato do vídeo não é suportado.'), { statusCode: 400 });
    }

    await fs.promises.mkdir(VIDEO_DIRECTORY, { recursive: true });
    const safePrefix = String(filename || 'video').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80) || 'video';
    const storedFilename = `${safePrefix}-${crypto.randomBytes(8).toString('hex')}.${extension}`;
    const filePath = path.join(VIDEO_DIRECTORY, storedFilename);
    const upload = fs.createWriteStream(filePath, { flags: 'wx' });
    let totalBytes = 0;
    let header = Buffer.alloc(0);
    let headerValidated = false;

    const validator = new Transform({
        transform(chunk, encoding, callback) {
            totalBytes += chunk.length;
            if (totalBytes > MAX_VIDEO_BYTES) {
                return callback(Object.assign(new Error('O vídeo não pode ultrapassar 200 MB.'), { statusCode: 413 }));
            }

            if (!headerValidated) {
                header = Buffer.concat([header, chunk]);
                if (header.length < 12) return callback();
                if (!validVideoHeader(header, contentType)) {
                    return callback(Object.assign(new Error('O conteúdo do ficheiro não corresponde a um vídeo válido.'), { statusCode: 400 }));
                }
                headerValidated = true;
                const firstChunk = header;
                header = Buffer.alloc(0);
                return callback(null, firstChunk);
            }
            return callback(null, chunk);
        },
        flush(callback) {
            if (!headerValidated && !validVideoHeader(header, contentType)) {
                return callback(Object.assign(new Error('O conteúdo do ficheiro não corresponde a um vídeo válido.'), { statusCode: 400 }));
            }
            if (!headerValidated) this.push(header);
            return callback();
        }
    });

    try {
        await pipelineAsync(readable, validator, upload);
        if (totalBytes < 16) {
            throw Object.assign(new Error('O vídeo está vazio ou incompleto.'), { statusCode: 400 });
        }
        return `/videos/${storedFilename}`;
    } catch (error) {
        await fs.promises.unlink(filePath).catch(() => { });
        throw error;
    }
}

function deleteVideoAsset(videoUrl) {
    const match = typeof videoUrl === 'string'
        ? videoUrl.match(/^\/videos\/([A-Za-z0-9_-]+\.(?:mp4|webm|ogv|mov))$/i)
        : null;
    if (!match) return;

    fs.promises.unlink(path.join(VIDEO_DIRECTORY, match[1])).catch((error) => {
        if (error.code !== 'ENOENT') {
            console.error('Não foi possível remover o vídeo do disco:', error.message);
        }
    });
}

module.exports = {
    storeVideoStream,
    deleteVideoAsset,
    MAX_VIDEO_BYTES
};
