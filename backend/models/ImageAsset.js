const mongoose = require('mongoose');

const imageAssetSchema = new mongoose.Schema({
    contentType: {
        type: String,
        enum: ['image/png', 'image/jpeg', 'image/webp'],
        required: true
    },
    dataBase64: {
        type: String,
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('ImageAsset', imageAssetSchema);
