
const mongoose = require('mongoose');

const satisfactionSchema = new mongoose.Schema({
    sessaoVisitante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisitorSession',
        required: true,
        unique: true
    },
    avaliacaoGeral: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    clarezaInformacao: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    comentario: {
        type: String,
        trim: true,
        default: '',
        maxlength: 1000
    },
    dadosDemonstracao: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

module.exports = mongoose.model('Satisfaction', satisfactionSchema);
