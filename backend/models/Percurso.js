
const mongoose = require('mongoose');

const percursoSchema = new mongoose.Schema({
    nome: {
        type: String,
        required: true,
        trim: true
    },
    descricao: {
        type: String,
        required: true,
        trim: true
    },
    duracaoEstimada: {
        type: Number,
        required: true,
        min: 1
    },
    pontosInteresse: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PointOfInterest'
    }],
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
}, { timestamps: true });

module.exports = mongoose.model('Percurso', percursoSchema);
