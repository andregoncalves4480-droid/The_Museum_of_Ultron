
const User = require('../models/User');
const Role = require('../models/Role');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const RevokedToken = require('../models/RevokedToken');
const crypto = require('crypto');
const mail = require('../utils/mail');
// Registar utilizador
const register = async (req, res) => {
    try {
        const { nome, password } = req.body;
        const email = typeof req.body.email === 'string'
            ? req.body.email.trim().toLowerCase()
            : '';
        const usernameRecebido = typeof req.body.username === 'string'
            ? req.body.username
            : email.split('@')[0];
        const username = usernameRecebido.trim().toLowerCase();

        // Validar campos
        if (
            typeof nome !== 'string' ||
            !nome.trim() ||
            !email ||
            typeof password !== 'string' ||
            !password ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !/^[a-z0-9._-]{3,30}$/.test(username)
        ) {
            return res.status(400).json({
                mensagem: 'Indica nome, email e password válidos. O username deve ter 3 a 30 caracteres.'
            });
        }

        // Verificar se o email já existe
        const utilizadorExiste = await User.findOne({
            $or: [{ email }, { username }]
        });

        if (utilizadorExiste) {
            return res.status(409).json({
                mensagem: 'Este email já está registado.'
            });
        }

        // Procurar o perfil padrão
        const roleUtilizador = await Role.findOne({
            nome: 'utilizador'
        });

        if (!roleUtilizador) {
            return res.status(500).json({
                mensagem: 'Perfil de utilizador não encontrado.'
            });
        }

        // Encriptar palavra-passe
        const passwordHash = await bcrypt.hash(password, 10);

        // Criar utilizador
        const novoUtilizador = await User.create({
            nome,
            username,
            email,
            password: passwordHash,
            role: roleUtilizador._id,
            estado: 'pendente'
        });

        res.status(201).json({
            mensagem: 'Registo efetuado! Aguarda aprovação do administrador.',
            utilizador: {
                id: novoUtilizador._id,
                nome: novoUtilizador.nome,
                username: novoUtilizador.username,
                email: novoUtilizador.email,
                role: roleUtilizador.nome,
                estado: novoUtilizador.estado
            }
        });

    } catch (error) {
        console.error('Erro no registo:', error);

        res.status(500).json({
            mensagem: 'Erro ao registar utilizador.'
        });
    }
};

// Iniciar sessão
const login = async (req, res) => {
    try {
        const { password } = req.body;
        const identificador = req.body.username || req.body.email;
        const username = typeof identificador === 'string'
            ? identificador.trim().toLowerCase()
            : '';

        // Validar campos
        if (!username || typeof password !== 'string' || !password) {
            return res.status(400).json({
                mensagem: 'Preenche todos os campos.'
            });
        }

        // Procurar utilizador e carregar o perfil
        const utilizador = await User.findOne({
            $or: [{ email: username }, { username }]
        })
            .populate('role');

        if (!utilizador) {
            return res.status(401).json({
                mensagem: 'Email ou palavra-passe incorretos.'
            });
        }

        // Comparar palavra-passe
        const passwordValida = await bcrypt.compare(
            password,
            utilizador.password
        );

        if (!passwordValida) {
            return res.status(401).json({
                mensagem: 'Email ou palavra-passe incorretos.'
            });
        }

        // Verificar estado da conta
        if (utilizador.estado !== 'ativo') {
            return res.status(403).json({
                mensagem: 'A tua conta ainda não está ativa.'
            });
        }

        // Verificar se o perfil existe
        if (!utilizador.role) {
            return res.status(403).json({
                mensagem: 'A conta não tem um perfil associado.'
            });
        }

        // Gerar token JWT
        const token = jwt.sign(
            {
                id: utilizador._id,
                role: utilizador.role.nome
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        res.status(200).json({
            mensagem: 'Login efetuado com sucesso!',
            token,
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                username: utilizador.username,
                email: utilizador.email,
                role: utilizador.role.nome
            }
        });

    } catch (error) {
        console.error('Erro no login:', error);

        res.status(500).json({
            mensagem: 'Erro ao iniciar sessão.'
        });
    }
};
// Terminar sessão
const logout = async (req, res) => {
    try {
        const authHeader = req.headers.authorization;

        // Obter o token
        const token = authHeader.split(' ')[1];

        // Obter os dados do token
        const dadosToken = jwt.decode(token);

        // Criar hash do token
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Guardar token na lista de revogados
        await RevokedToken.create({
            tokenHash,
            expiresAt: new Date(dadosToken.exp * 1000)
        });

        res.status(200).json({
            mensagem: 'Sessão terminada com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao terminar sessão:', error);

        res.status(500).json({
            mensagem: 'Erro ao terminar sessão.'
        });
    }
};

const sendPasswordReset = async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ mensagem: 'Indica um email válido.' });
    const user = await User.findOne({ email });
    if (user) {
        const raw = crypto.randomBytes(32).toString('hex');
        user.passwordResetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
        user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
        await user.save();
        const link = `${process.env.FRONTEND_URL || 'http://localhost:5173'}#reset-password?token=${raw}`;
        try {
            await mail.send(email, 'Reposição da palavra-passe', `Para escolher uma nova palavra-passe, abre: ${link}\nO link expira em 1 hora.`);
        } catch (mailError) {
            user.passwordResetTokenHash = undefined;
            user.passwordResetExpires = undefined;
            await user.save();
            console.error('Erro SMTP ao pedir reposição de password:', mailError.message);
            return res.status(503).json({ mensagem: 'Não foi possível enviar o email. Verifica a configuração SMTP.' });
        }
    }
    return res.json({ mensagem: 'Se existir uma conta para esse email, receberás um link de reposição.' });
};

const resetPassword = async (req, res) => {
    const { token, password } = req.body;
    if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ mensagem: 'A palavra-passe deve ter pelo menos 8 caracteres.' });
    const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex');
    const user = await User.findOne({ passwordResetTokenHash: hash, passwordResetExpires: { $gt: new Date() } });
    if (!user) return res.status(400).json({ mensagem: 'O link é inválido ou expirou.' });
    user.password = await bcrypt.hash(password, 10);
    user.passwordResetTokenHash = undefined; user.passwordResetExpires = undefined;
    await user.save();
    return res.json({ mensagem: 'Palavra-passe atualizada. Já podes iniciar sessão.' });
};
module.exports = { register, login, logout, sendPasswordReset, resetPassword};
