
const mongoose = require('mongoose');

const visitorMessageSchema = new mongoose.Schema({
    sessaoVisitante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisitorSession',
        required: true
    },
    remetente: {
        type: String,
        enum: ['visitante', 'museu'],
        required: true
    },
    mensagem: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },
    lida: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

module.exports = mongoose.model('VisitorMessage', visitorMessageSchema);
