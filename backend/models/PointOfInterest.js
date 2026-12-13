
const mongoose = require('mongoose');

const pointOfInterestSchema = new mongoose.Schema({
    titulo: {
        type: String,
        required: true,
        trim: true
    },
    descricao: {
        type: String,
        required: true,
        trim: true
    },
    categoria: {
        type: String,
        required: true,
        trim: true
    },
    sala: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Room',
        required: true
    },
    imagem: {
        type: String,
        default: null
    },
    documentos: [{
        type: String,
        trim: true
    }],
    video: {
        type: String,
        trim: true,
        default: null
    },
    criadoPor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    estadoPublicacao: {
        type: String,
        enum: ['rascunho', 'publicado'],
        default: 'rascunho'
    }
}, {
    timestamps: true
});

module.exports = mongoose.model(
    'PointOfInterest',
    pointOfInterestSchema
);
