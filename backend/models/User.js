
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    nome: {
        type: String,
        required: true,
        trim: true
    },

    username: {
        type: String,
        unique: true,
        sparse: true,
        lowercase: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    password: {
        type: String,
        required: true
    },

    role: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Role',
        required: true
    },

    estado: {
        type: String,
        enum: ['confirmacao_pendente', 'pendente', 'ativo', 'inativo', 'rejeitado'],
        default: 'pendente'
    },

    dataRegisto: {
        type: Date,
        default: Date.now
    },

    fotoPerfil: {
        type: String,
        default: null,
        trim: true
    },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    emailConfirmationTokenHash: { type: String, select: false },
    emailConfirmationExpires: { type: Date, select: false },
    pendingEmail: { type: String, lowercase: true, trim: true },
    emailChangeTokenHash: { type: String, select: false },
    emailChangeExpires: { type: Date, select: false }
}, {
    timestamps: true
});

module.exports = mongoose.model('User', userSchema);
