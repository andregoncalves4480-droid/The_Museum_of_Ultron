
const mongoose = require('mongoose');

const challengeAttemptSchema = new mongoose.Schema({
    sessaoVisitante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisitorSession',
        required: true
    },
    desafio: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Challenge',
        required: true
    },
    respostaEscolhida: {
        type: Number,
        required: true
    },
    correta: {
        type: Boolean,
        required: true
    },
    pontosObtidos: {
        type: Number,
        default: 0
    }
}, { timestamps: true });

challengeAttemptSchema.index(
    { sessaoVisitante: 1, desafio: 1 },
    { unique: true }
);

module.exports = mongoose.model('ChallengeAttempt', challengeAttemptSchema);
