
const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    sessaoVisitante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VisitorSession',
        required: true
    },

    cliente: {
        nome: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            maxlength: 254
        }
    },

    produtos: [{
        produto: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Product',
            required: true
        },
        nome: {
            type: String,
            required: true
        },
        precoUnitario: {
            type: Number,
            required: true
        },
        quantidade: {
            type: Number,
            required: true,
            min: 1
        },
        subtotal: {
            type: Number,
            required: true
        }
    }],

    total: {
        type: Number,
        required: true,
        min: 0
    },

    estado: {
        type: String,
        enum: [
            'pendente',
            'pago',
            'em_preparacao',
            'pronto',
            'concluido',
            'cancelado'
        ],
        default: 'pendente'
    },

    pagamento: {
        tipo: {
            type: String,
            default: 'simulado'
        },
        referencia: {
            type: String,
            default: null
        },
        dataPagamento: {
            type: Date,
            default: null
        }
    },

    dadosDemonstracao: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('Order', orderSchema);
