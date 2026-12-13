
const mongoose = require('mongoose');

const visitorSessionSchema = new mongoose.Schema({
    tokenHash: {
        type: String,
        required: true,
        unique: true
    },
    ativa: {
        type: Boolean,
        default: true
    },
    dataInicio: {
        type: Date,
        default: Date.now
    },
    ultimaAtividade: {
        type: Date,
        default: Date.now
    },
    expiresAt: {
        type: Date,
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model(
    'VisitorSession',
    visitorSessionSchema
);
