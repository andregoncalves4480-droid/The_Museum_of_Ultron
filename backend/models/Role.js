
const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema({
    nome: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true
    },

    descricao: {
        type: String,
        required: true,
        trim: true
    },

    permissoes: [{
        type: String,
        trim: true
    }]

}, {
    timestamps: true
});

module.exports = mongoose.model('Role', roleSchema);
