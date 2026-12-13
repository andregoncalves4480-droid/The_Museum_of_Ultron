
const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
    nome: {
        type: String,
        required: true,
        trim: true
    },
    descricao: {
        type: String,
        trim: true
    },
    imagem: {
        type: String,
        default: null,
        trim: true
    },
    piso: {
        type: Number,
        default: 0
    },
    estadoPublicacao: {
        type: String,
        enum: ['rascunho', 'publicado'],
        default: 'rascunho'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Room', roomSchema);
