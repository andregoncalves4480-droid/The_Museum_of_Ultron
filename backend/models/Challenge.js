
const mongoose = require('mongoose');

const challengeSchema = new mongoose.Schema({
    pergunta: {
        type: String,
        required: true,
        trim: true
    },
    opcoes: {
        type: [String],
        required: true,
        validate: {
            validator: opcoes => opcoes.length >= 2 && opcoes.length <= 4,
            message: 'O desafio deve ter entre 2 e 4 opções.'
        }
    },
    respostaCorreta: {
        type: Number,
        required: true,
        min: 0
    },
    pontos: {
        type: Number,
        required: true,
        min: 1
    },
    pontoInteresse: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PointOfInterest',
        required: true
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
}, { timestamps: true });

challengeSchema.pre('validate', function (next) {
    if (
        Array.isArray(this.opcoes) &&
        this.respostaCorreta >= this.opcoes.length
    ) {
        this.invalidate(
            'respostaCorreta',
            'A resposta correta tem de corresponder a uma das opções.'
        );
    }

    next();
});

module.exports = mongoose.model('Challenge', challengeSchema);
