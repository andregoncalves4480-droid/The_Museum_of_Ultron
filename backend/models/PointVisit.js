
const mongoose = require('mongoose');

const pointVisitSchema = new mongoose.Schema({
    sessaoVisitante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisitorSession',
        required: true
    },
    pontoInteresse: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PointOfInterest',
        required: true
    },
    dataVisita: {
        type: Date,
        default: Date.now
    }
}, { timestamps: true });

pointVisitSchema.index(
    { sessaoVisitante: 1, pontoInteresse: 1 },
    { unique: true }
);

module.exports = mongoose.model('PointVisit', pointVisitSchema);
