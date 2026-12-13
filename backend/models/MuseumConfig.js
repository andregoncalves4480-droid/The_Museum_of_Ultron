
const mongoose = require('mongoose');

const museumConfigSchema = new mongoose.Schema({
    nome: {
        type: String,
        required: true,
        trim: true
    },
    descricao: {
        type: String,
        trim: true
    },
    morada: {
        type: String,
        trim: true
    },
    telefone: {
        type: String,
        trim: true
    },
    email: {
        type: String,
        trim: true
    },
    website: {
        type: String,
        trim: true
    },
    horario: {
        type: String,
        trim: true
    },
    precoEntrada: {
        type: Number,
        default: 0
    },
    imagem: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('MuseumConfig', museumConfigSchema);
