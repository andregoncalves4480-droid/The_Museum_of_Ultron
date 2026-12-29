
const mongoose = require('mongoose');

const routeCompletionSchema = new mongoose.Schema({
    sessaoVisitante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisitorSession',
        required: true
    },
    percurso: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Percurso',
        required: true
    },
    pontosObtidos: {
        type: Number,
        default: 0
    },
    dataConclusao: {
        type: Date,
        default: Date.now
    },
    dadosDemonstracao: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

routeCompletionSchema.index(
    { sessaoVisitante: 1, percurso: 1 },
    { unique: true }
);

module.exports = mongoose.model('RouteCompletion', routeCompletionSchema);
