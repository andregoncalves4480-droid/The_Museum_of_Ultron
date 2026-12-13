
const mongoose = require('mongoose');

const qrLoginSchema = new mongoose.Schema({
    tokenHash: {
        type: String,
        required: true,
        unique: true
    },
    utilizador: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    utilizado: {
        type: Boolean,
        default: false
    },
    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('QRLogin', qrLoginSchema);
