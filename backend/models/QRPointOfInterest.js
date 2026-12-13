
const mongoose = require('mongoose');

const qrPointOfInterestSchema = new mongoose.Schema({
    token: {
        type: String,
        unique: true,
        sparse: true
    },
    tokenHash: {
        type: String,
        required: true,
        unique: true
    },
    ponto: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PointOfInterest',
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('QRPointOfInterest', qrPointOfInterestSchema);
