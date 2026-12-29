
const User = require('../models/User');
const Role = require('../models/Role');
const bcrypt = require('bcrypt');
const mail = require('../utils/mail');

// Obter paginação
const obterPaginacao = (query) => {
    const pagina = Number.parseInt(query.pagina, 10) || 1;
    const limite = Number.parseInt(query.limite, 10) || 10;

    if (
        !Number.isInteger(pagina) ||
        !Number.isInteger(limite) ||
        pagina < 1 ||
        limite < 1 ||
        limite > 100
    ) {
        return null;
    }

    return {
        pagina,
        limite,
        salto: (pagina - 1) * limite
    };
};

// Escapar caracteres especiais da pesquisa
const escaparRegex = (texto) => {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Construir filtros da listagem
const obterFiltros = async (query, estadoForcado = null) => {
    const filtro = {};

    if (estadoForcado) {
        filtro.estado = estadoForcado;
    } else if (query.estado) {
        const estadosPermitidos = [
            'confirmacao_pendente',
            'pendente',
            'ativo',
            'inativo',
            'rejeitado'
        ];

        if (!estadosPermitidos.includes(query.estado)) {
            return { erro: 'Estado inválido.' };
        }

        filtro.estado = query.estado;
    }

    if (query.role) {
        const role = await Role.findOne({
            nome: query.role.toLowerCase().trim()
        });

        if (!role) {
            return { erro: 'Perfil não encontrado.' };
        }

        filtro.role = role._id;
    }

    if (query.pesquisa) {
        const pesquisa = escaparRegex(query.pesquisa.trim());

        filtro.$or = [
            { nome: { $regex: pesquisa, $options: 'i' } },
            { email: { $regex: pesquisa, $options: 'i' } }
        ];
    }

    return { filtro };
};

// Obter ordenação
const obterOrdenacao = (query) => {
    const camposPermitidos = {
        nome: 'nome',
        email: 'email',
        estado: 'estado',
        data: 'createdAt'
    };

    const campo = camposPermitidos[query.ordenar] || 'createdAt';
    const direcao = query.direcao === 'asc' ? 1 : -1;

    return { [campo]: direcao };
};

// Listar todos os utilizadores
const listarUtilizadores = async (req, res) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const resultadoFiltros = await obterFiltros(req.query);

        if (resultadoFiltros.erro) {
            return res.status(400).json({
                mensagem: resultadoFiltros.erro
            });
        }

        const { filtro } = resultadoFiltros;
        const ordenacao = obterOrdenacao(req.query);

        const [utilizadores, total] = await Promise.all([
            User.find(filtro)
                .select('-password')
                .populate('role', 'nome descricao')
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            User.countDocuments(filtro)
        ]);

        res.status(200).json({
            mensagem: 'Utilizadores encontrados com sucesso!',
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            utilizadores
        });

    } catch (error) {
        console.error('Erro ao listar utilizadores:', error);

        res.status(500).json({
            mensagem: 'Erro ao consultar utilizadores.'
        });
    }
};

// Listar utilizadores pendentes
const listarPendentes = async (req, res) => {
    try {
        const paginacao = obterPaginacao(req.query);

        if (!paginacao) {
            return res.status(400).json({
                mensagem: 'Parâmetros de paginação inválidos.'
            });
        }

        const resultadoFiltros = await obterFiltros(
            req.query,
            'pendente'
        );

        if (resultadoFiltros.erro) {
            return res.status(400).json({
                mensagem: resultadoFiltros.erro
            });
        }

        const { filtro } = resultadoFiltros;
        const ordenacao = obterOrdenacao(req.query);

        const [utilizadores, total] = await Promise.all([
            User.find(filtro)
                .select('-password')
                .populate('role', 'nome descricao')
                .sort(ordenacao)
                .skip(paginacao.salto)
                .limit(paginacao.limite),

            User.countDocuments(filtro)
        ]);

        res.status(200).json({
            mensagem: 'Utilizadores pendentes encontrados!',
            total,
            pagina: paginacao.pagina,
            limite: paginacao.limite,
            totalPaginas: Math.ceil(total / paginacao.limite),
            utilizadores
        });

    } catch (error) {
        console.error('Erro ao listar pendentes:', error);

        res.status(500).json({
            mensagem: 'Erro ao consultar utilizadores pendentes.'
        });
    }
};

// Aprovar registo de utilizador
const aprovarUtilizador = async (req, res) => {
    try {
        const utilizador = await User.findById(req.params.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador.estado !== 'pendente') {
            return res.status(400).json({
                mensagem: 'Este utilizador não está pendente.'
            });
        }

        utilizador.estado = 'ativo';
        await utilizador.save();
        await mail.notifyAccountStateChange(utilizador);

        res.status(200).json({
            mensagem: 'Utilizador aprovado com sucesso!',
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                email: utilizador.email,
                estado: utilizador.estado
            }
        });

    } catch (error) {
        console.error('Erro ao aprovar utilizador:', error);

        res.status(500).json({
            mensagem: 'Erro ao aprovar utilizador.'
        });
    }
};

// Rejeitar registo de utilizador
const rejeitarUtilizador = async (req, res) => {
    try {
        const utilizador = await User.findById(req.params.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador.estado !== 'pendente') {
            return res.status(400).json({
                mensagem: 'Este utilizador não está pendente.'
            });
        }

        utilizador.estado = 'rejeitado';
        await utilizador.save();
        await mail.notifyAccountStateChange(utilizador);

        res.status(200).json({
            mensagem: 'Registo rejeitado com sucesso!',
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                email: utilizador.email,
                estado: utilizador.estado
            }
        });

    } catch (error) {
        console.error('Erro ao rejeitar utilizador:', error);

        res.status(500).json({
            mensagem: 'Erro ao rejeitar utilizador.'
        });
    }
};
// Rejeitar registo de utilizador
const reverUtilizador = async (req, res) => {
    try {
        const utilizador = await User.findById(req.params.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador.estado !== 'rejeitado') {
            return res.status(400).json({
                mensagem: 'Este utilizador não está rejeitado.'
            });
        }

        utilizador.estado = 'pendente';
        await utilizador.save();
        await mail.notifyAccountStateChange(utilizador);

        res.status(200).json({
            mensagem: 'Registo reverteido com sucesso!',
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                email: utilizador.email,
                estado: utilizador.estado
            }
        });

    } catch (error) {
        console.error('Erro ao rever utilizador:', error);

        res.status(500).json({
            mensagem: 'Erro ao rever utilizador.'
        });
    }
};
// Alterar perfil de um utilizador
const alterarPerfil = async (req, res) => {
    try {
        const { role } = req.body;

        if (!role || typeof role !== 'string') {
            return res.status(400).json({
                mensagem: 'Indica o perfil pretendido.'
            });
        }

        const utilizador = await User.findById(req.params.id)
            .populate('role');

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador._id.toString() === req.utilizador.id.toString()) {
            return res.status(403).json({
                mensagem: 'Não podes alterar o teu próprio perfil.'
            });
        }

        const roleEncontrado = await Role.findOne({
            nome: role.toLowerCase().trim()
        });

        if (!roleEncontrado) {
            return res.status(404).json({
                mensagem: 'Perfil não encontrado.'
            });
        }

        if (
            utilizador.role.nome === 'administrador' &&
            roleEncontrado.nome !== 'administrador' &&
            utilizador.estado === 'ativo'
        ) {
            const totalAdministradores = await User.countDocuments({
                role: utilizador.role._id,
                estado: 'ativo'
            });

            if (totalAdministradores <= 1) {
                return res.status(403).json({
                    mensagem: 'Não podes retirar o perfil ao último administrador ativo.'
                });
            }
        }

        utilizador.role = roleEncontrado._id;
        await utilizador.save();

        res.status(200).json({
            mensagem: 'Perfil alterado com sucesso!',
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                email: utilizador.email,
                role: roleEncontrado.nome
            }
        });

    } catch (error) {
        console.error('Erro ao alterar perfil:', error);

        res.status(500).json({
            mensagem: 'Erro ao alterar perfil.'
        });
    }
};

// Desativar conta de um utilizador
const desativarUtilizador = async (req, res) => {
    try {
        const utilizador = await User.findById(req.params.id)
            .populate('role');

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador._id.toString() === req.utilizador.id.toString()) {
            return res.status(403).json({
                mensagem: 'Não podes desativar a tua própria conta.'
            });
        }

        if (utilizador.estado !== 'ativo') {
            return res.status(400).json({
                mensagem: 'Esta conta não está ativa.'
            });
        }

        if (utilizador.role.nome === 'administrador') {
            const totalAdministradores = await User.countDocuments({
                role: utilizador.role._id,
                estado: 'ativo'
            });

            if (totalAdministradores <= 1) {
                return res.status(403).json({
                    mensagem: 'Não podes desativar o último administrador ativo.'
                });
            }
        }

        utilizador.estado = 'inativo';
        await utilizador.save();
        await mail.notifyAccountStateChange(utilizador);

        res.status(200).json({
            mensagem: 'Conta desativada com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao desativar utilizador:', error);

        res.status(500).json({
            mensagem: 'Erro ao desativar conta.'
        });
    }
};

// Reativar conta de um utilizador
const reativarUtilizador = async (req, res) => {
    try {
        const utilizador = await User.findById(req.params.id);

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador.estado !== 'inativo') {
            return res.status(400).json({
                mensagem: 'Esta conta não está desativada.'
            });
        }

        utilizador.estado = 'ativo';
        await utilizador.save();
        await mail.notifyAccountStateChange(utilizador);

        res.status(200).json({
            mensagem: 'Conta reativada com sucesso!',
            utilizador: {
                id: utilizador._id,
                nome: utilizador.nome,
                email: utilizador.email,
                estado: utilizador.estado
            }
        });

    } catch (error) {
        console.error('Erro ao reativar utilizador:', error);

        res.status(500).json({
            mensagem: 'Erro ao reativar conta.'
        });
    }
};

// Eliminar conta de um utilizador
const eliminarUtilizador = async (req, res) => {
    try {
        const utilizador = await User.findById(req.params.id)
            .populate('role');

        if (!utilizador) {
            return res.status(404).json({
                mensagem: 'Utilizador não encontrado.'
            });
        }

        if (utilizador._id.toString() === req.utilizador.id.toString()) {
            return res.status(403).json({
                mensagem: 'Não podes eliminar a tua própria conta.'
            });
        }

        if (
            utilizador.role.nome === 'administrador' &&
            utilizador.estado === 'ativo'
        ) {
            const totalAdministradores = await User.countDocuments({
                role: utilizador.role._id,
                estado: 'ativo'
            });

            if (totalAdministradores <= 1) {
                return res.status(403).json({
                    mensagem: 'Não podes eliminar o último administrador ativo.'
                });
            }
        }

        await User.findByIdAndDelete(req.params.id);

        res.status(200).json({
            mensagem: 'Conta eliminada com sucesso!'
        });

    } catch (error) {
        console.error('Erro ao eliminar utilizador:', error);

        res.status(500).json({
            mensagem: 'Erro ao eliminar conta.'
        });
    }
};

// Criar utilizador através do administrador
const criarUtilizador = async (req, res) => {
    try {
        const { nome, email, password, role } = req.body;

        if (
            !nome || typeof nome !== 'string' ||
            !email || typeof email !== 'string' ||
            !password || typeof password !== 'string' ||
            !role || typeof role !== 'string'
        ) {
            return res.status(400).json({
                mensagem: 'Preenche todos os campos corretamente.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                mensagem: 'A palavra-passe deve ter pelo menos 8 caracteres.'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                mensagem: 'Indica um email válido.'
            });
        }

        const utilizadorExiste = await User.findOne({
            email: emailNormalizado
        });

        if (utilizadorExiste) {
            return res.status(409).json({
                mensagem: 'Este email já está registado.'
            });
        }

        const perfil = await Role.findOne({
            nome: role.toLowerCase().trim()
        });

        if (!perfil) {
            return res.status(400).json({
                mensagem: 'O perfil indicado não existe.'
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const novoUtilizador = await User.create({
            nome: nome.trim(),
            email: emailNormalizado,
            password: passwordHash,
            role: perfil._id,
            estado: 'ativo'
        });
        await mail.notifyAccountStateChange(novoUtilizador);

        res.status(201).json({
            mensagem: 'Utilizador criado com sucesso!',
            utilizador: {
                id: novoUtilizador._id,
                nome: novoUtilizador.nome,
                email: novoUtilizador.email,
                role: perfil.nome,
                estado: novoUtilizador.estado
            }
        });

    } catch (error) {
        console.error('Erro ao criar utilizador:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                mensagem: 'Este email já está registado.'
            });
        }

        res.status(500).json({
            mensagem: 'Erro ao criar utilizador.'
        });
    }
};

module.exports = {
    listarUtilizadores,
    listarPendentes,
    aprovarUtilizador,
    rejeitarUtilizador,
    reverUtilizador,
    alterarPerfil,
    desativarUtilizador,
    reativarUtilizador,
    eliminarUtilizador,
    criarUtilizador
};
