
const mongoose = require('mongoose');

const layoutConfigSchema = new mongoose.Schema({
    pontoInteresse: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PointOfInterest',
        required: true,
        unique: true
    },
    modelo: {
        type: String,
        enum: ['imagem-destaque', 'imagem-texto'],
        required: true
    },
    ordemSecoes: {
        type: [{
            type: String,
            enum: ['descricao', 'galeria', 'video', 'documentos']
        }],
        default: ['descricao', 'galeria', 'video', 'documentos']
    },
    secoesAtivas: {
        type: [{
            type: String,
            enum: ['galeria', 'video', 'documentos']
        }],
        default: []
    },
    estadoPublicacao: {
        type: String,
        enum: ['rascunho', 'publicado'],
        default: 'rascunho'
    },
    criadoPor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model(
    'LayoutConfig',
    layoutConfigSchema
);
