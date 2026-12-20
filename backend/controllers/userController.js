
const User = require('../models/User');
const bcrypt = require('bcrypt');
const uploads = require('../middleware/uploads');
const fs = require('fs');
const path = require('path');
const deleteImageAsset = require('../utils/deleteImageAsset');
const crypto = require('crypto');
const mail = require('../utils/mail');
// Consultar o próprio perfil
const consultarPerfil = async (req, res) => {
    try {
        const utilizador = await User.findById(req.utilizador.id)
            .select('-password')
            .populate('role', 'nome descricao');

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        res.status(200).json({
            mensagem: 'Perfil consultado com sucesso!',
            utilizador
        });

    } catch (error) {
        console.error('Erro ao consultar perfil:', error);

        res.status(500).json({
            mensagem: 'Erro ao consultar perfil.'
        });
    }
};

// Atualizar dados do próprio perfil
const alterarNome = async (req, res) => {
    try {
        const { nome } = req.body;

        if (!nome || !nome.trim()) {
            return res.status(400).json({
                mensagem: 'Indica o teu nome.'
            });
        }

        const utilizador = await User.findByIdAndUpdate(
            req.utilizador.id,
            {
                nome: nome.trim()
            },
            {
                new: true,
                runValidators: true
            }
        )
            .select('-password')
            .populate('role', 'nome descricao');

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        res.status(200).json({
            mensagem: 'Perfil atualizado com sucesso!',
            utilizador
        });

    } catch (error) {
        console.error('Erro ao atualizar perfil:', error);

        res.status(500).json({
            mensagem: 'Erro ao atualizar perfil.'
        });
    }
};

// Alterar email do próprio utilizador
const alterarEmail = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email || !email.trim()) {
            return res.status(400).json({
                mensagem: 'Indica o novo email.'
            });
        }

        const novoEmail = email.trim().toLowerCase();

        // Verificar formato do email
        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(novoEmail)) {
            return res.status(400).json({
                mensagem: 'Indica um email válido.'
            });
        }

        // Verificar se o email já pertence a outro utilizador
        const emailExiste = await User.findOne({
            email: novoEmail,
            _id: { $ne: req.utilizador.id }
        });

        if (emailExiste) {
            return res.status(409).json({
                mensagem: 'Este email já está associado a outra conta.'
            });
        }

        const utilizador = await User.findById(req.utilizador.id).populate('role', 'nome descricao');

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        const raw = crypto.randomBytes(32).toString('hex');
        utilizador.pendingEmail = novoEmail;
        utilizador.emailChangeTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
        utilizador.emailChangeExpires = new Date(Date.now() + 60 * 60 * 1000);
        await utilizador.save();
        const link = `${process.env.FRONTEND_URL || 'http://localhost:5173'}#confirm-email?token=${raw}`;
        try {
            await mail.send(utilizador.email, 'Confirmação da alteração de email', `Foi pedida a alteração do email da tua conta para ${novoEmail}. Confirma aqui: ${link}\nO link expira em 1 hora.`);
        } catch (mailError) {
            utilizador.pendingEmail = undefined;
            utilizador.emailChangeTokenHash = undefined;
            utilizador.emailChangeExpires = undefined;
            await utilizador.save();
            console.error('Erro SMTP ao pedir alteração de email:', mailError.message);
            return res.status(503).json({ mensagem: 'Não foi possível enviar o email de confirmação. Verifica a configuração SMTP.' });
        }
        res.status(202).json({ mensagem: 'Enviámos um link de confirmação para o teu email atual.' });

    } catch (error) {
        console.error('Erro ao alterar email:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                mensagem: 'Este email já está associado a outra conta.'
            });
        }

        res.status(500).json({
            mensagem: 'Erro ao alterar email.'
        });
    }
};

const confirmarEmail = async (req, res) => {
    const hash = crypto.createHash('sha256').update(String(req.body.token || req.query.token || '')).digest('hex');
    const utilizador = await User.findOne({ emailChangeTokenHash: hash, emailChangeExpires: { $gt: new Date() } }).select('+emailChangeTokenHash +emailChangeExpires');
    if (!utilizador) return res.status(400).json({ mensagem: 'O link é inválido ou expirou.' });
    const emailExiste = await User.findOne({ email: utilizador.pendingEmail, _id: { $ne: utilizador._id } });
    if (emailExiste) return res.status(409).json({ mensagem: 'Este email já está associado a outra conta.' });
    utilizador.email = utilizador.pendingEmail;
    utilizador.pendingEmail = undefined; utilizador.emailChangeTokenHash = undefined; utilizador.emailChangeExpires = undefined;
    await utilizador.save();
    res.json({ mensagem: 'Email alterado com sucesso.' });
};

// Alterar palavra-passe do próprio utilizador
const alterarPassword = async (req, res) => {
    try {
        const { passwordAtual, novaPassword } = req.body;

        if (!passwordAtual || !novaPassword) {
            return res.status(400).json({
                mensagem: 'Preenche todos os campos.'
            });
        }

        if (novaPassword.length < 8) {
            return res.status(400).json({
                mensagem: 'A nova palavra-passe deve ter pelo menos 8 caracteres.'
            });
        }

        const utilizador = await User.findById(req.utilizador.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        // Verificar palavra-passe atual
        const passwordValida = await bcrypt.compare(
            passwordAtual,
            utilizador.password
        );

        if (!passwordValida) {
            return res.status(401).json({
                mensagem: 'A palavra-passe atual está incorreta.'
            });
        }

        // Impedir reutilização da palavra-passe atual
        const mesmaPassword = await bcrypt.compare(
            novaPassword,
            utilizador.password
        );

        if (mesmaPassword) {
            return res.status(400).json({
                mensagem: 'A nova palavra-passe deve ser diferente da atual.'
            });
        }

        // Encriptar nova palavra-passe
        utilizador.password = await bcrypt.hash(novaPassword, 10);

        await utilizador.save();

        res.status(200).json({
            mensagem: 'Palavra-passe alterada com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao alterar palavra-passe:', error);

        res.status(500).json({
            mensagem: 'Erro ao alterar palavra-passe.'
        });
    }
};

// Atualizar fotografia de perfil
const alterarFotoPerfil = async (req, res, next) => {
    try {
        if (!req.body.base64image) {
            return res.status(400).json({
                mensagem: 'Envia uma imagem.'
            });
        }

        const utilizador = await User.findById(req.utilizador.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        const fotografiaAntiga = utilizador.fotoPerfil;

        const caminhoImagem = await uploads(req, 'profiles');

        if (!caminhoImagem) {
            return res.status(500).json({
                mensagem: 'Não foi possível guardar a imagem.'
            });
        }

        utilizador.fotoPerfil = caminhoImagem;

        await utilizador.save();

        eliminarImagem(fotografiaAntiga);

        res.status(200).json({
            mensagem: 'Fotografia de perfil atualizada com sucesso!',
            fotoPerfil: utilizador.fotoPerfil
        });

    } catch (error) {
        console.error('Erro ao atualizar fotografia:', error);

        res.status(500).json({
            mensagem: 'Erro ao atualizar fotografia de perfil.'
        });
    }
};

// Remover fotografia de perfil
const removerFotoPerfil = async (req, res) => {
    try {
        const utilizador = await User.findById(req.utilizador.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (!utilizador.fotoPerfil) {
            return res.status(400).json({
                mensagem: 'Não tens nenhuma fotografia de perfil.'
            });
        }

        const fotografiaAntiga = utilizador.fotoPerfil;

        utilizador.fotoPerfil = null;

        await utilizador.save();

        eliminarImagem(fotografiaAntiga);

        res.status(200).json({
            mensagem: 'Fotografia de perfil removida com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao remover fotografia:', error);

        res.status(500).json({
            mensagem: 'Erro ao remover fotografia de perfil.'
        });
    }
};
// Eliminar fotografia do servidor
const eliminarImagem = (caminhoImagem) => {
    deleteImageAsset(caminhoImagem);
    if (!caminhoImagem || !caminhoImagem.startsWith('images/profiles/')) {
        return;
    }

    const nomeImagem = path.basename(caminhoImagem);

    const caminhoCompleto = path.join(
        __dirname,
        '..',
        'images',
        'profiles',
        nomeImagem
    );

    if (fs.existsSync(caminhoCompleto)) {
        fs.unlinkSync(caminhoCompleto);
    }
};


module.exports = {
    consultarPerfil,
    alterarNome,
    alterarEmail,
    alterarPassword,
    alterarFotoPerfil,
    removerFotoPerfil,
    confirmarEmail
};
