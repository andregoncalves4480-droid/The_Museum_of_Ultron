
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const Role = require('../models/Role');
const User = require('../models/User');
const MuseumConfig = require('../models/MuseumConfig');
const Room = require('../models/Room');
const PointOfInterest = require('../models/PointOfInterest');
const Percurso = require('../models/Percurso');
const Challenge = require('../models/Challenge');
const Product = require('../models/Product');
const LayoutConfig = require('../models/LayoutConfig');
const QRPointOfInterest = require('../models/QRPointOfInterest');
const VisitorSession = require('../models/VisitorSession');
const Satisfaction = require('../models/Satisfaction');
const Order = require('../models/Order');
const RouteCompletion = require('../models/RouteCompletion');
const seedMuseuContent = require('./seedMuseuContent.json');

const DEMO_DATABASE_NAME = 'museu';
const DEMO_PASSWORD = 'UltronGoat';
const DEMO_ACCOUNTS = [
    {
        nome: 'André Gonçalves',
        username: 'andregoncalves',
        email: 'andregoncalves4480@gmail.com',
        role: 'administrador'
    },
    {
        nome: 'Diogo Teixeira',
        username: 'diogteixeira',
        email: 'Diogo3131teixeira@gmail.com',
        role: 'gestor'
    },
    {
        nome: 'Tohsaka',
        username: 'tohsaka',
        email: 'rin.tohsaka.supremacy@gmail.com',
        role: 'utilizador'
    }
];

function validarDestinoDemonstracao(uri, argumentos = []) {
    if (!argumentos.includes('--confirmar-base-local-demo')) {
        throw new Error('Executa a seed apenas com --confirmar-base-local-demo.');
    }
    if (!uri) {
        throw new Error('Define DEMO_MONGODB_URI para a base local museu.');
    }

    let destino;
    try {
        destino = new URL(uri);
    } catch {
        throw new Error('DEMO_MONGODB_URI não é uma ligação MongoDB válida.');
    }

    const hostsLocais = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
    const nomeBase = decodeURIComponent(destino.pathname.replace(/^\//, ''));
    if (
        destino.protocol !== 'mongodb:' ||
        !hostsLocais.has(destino.hostname) ||
        nomeBase !== DEMO_DATABASE_NAME
    ) {
        throw new Error(`A seed só aceita a base local ${DEMO_DATABASE_NAME}.`);
    }

    return uri;
}

function validarConteudoMinimo() {
    const minimos = {
        museumconfigs: 1,
        rooms: 3,
        pointofinterests: 6,
        percursos: 2,
        challenges: 4,
        products: 4
    };
    const insuficientes = Object.entries(minimos)
        .filter(([colecao, minimo]) => (seedMuseuContent[colecao] || []).length < minimo)
        .map(([colecao]) => colecao);

    if (insuficientes.length) {
        throw new Error(`O fixture de demonstração não cumpre os mínimos: ${insuficientes.join(', ')}.`);
    }
    return true;
}

// Perfis do sistema
const roles = [
    {
        nome: 'administrador',
        descricao: 'Acesso total à gestão do museu e das contas.',
        permissoes: ['*']
    },
    {
        nome: 'gestor',
        descricao: 'Gestão dos conteúdos, espaços, atividades e operações do museu.',
        permissoes: [
            'salas:gerir',
            'pontos-interesse:gerir',
            'rotas:gerir',
            'desafios:gerir',
            'produtos:gerir',
            'encomendas:gerir',
            'conteudos:publicar',
            'layouts:gerir',
            'estatisticas:consultar'
        ]
    },
    {
        nome: 'utilizador',
        descricao: 'Criação e edição de conteúdos em rascunho.',
        permissoes: [
            'conteudos:criar',
            'conteudos:editar',
            'pontos-interesse:criar',
            'pontos-interesse:editar',
            'media:gerir',
            'percursos:criar',
            'percursos:editar',
            'desafios:criar',
            'desafios:editar',
            'layouts:criar',
            'layouts:editar',
            'mensagens:responder'
        ]
    }
];

// Criar ou atualizar um registo através de um campo
const guardarRegisto = async (Modelo, campo, valor, dados) => {
    return await Modelo.findOneAndUpdate(
        { [campo]: valor },
        { $set: dados },
        {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true
        }
    );
};

// Atualizar ou criar conteúdos mantendo os IDs e relações do export do MongoDB.
const guardarPorId = async (Modelo, dados, camposExtra = {}) => {
    if (!mongoose.Types.ObjectId.isValid(dados._id)) {
        throw new Error(`ID inválido nos dados de demonstração de ${Modelo.modelName}.`);
    }

    const { _id, ...campos } = dados;
    return Modelo.findOneAndUpdate(
        { _id: new mongoose.Types.ObjectId(_id) },
        { $set: { ...campos, ...camposExtra } },
        {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true
        }
    );
};

async function prepararContasDemonstracao(perfis) {
    const password = await bcrypt.hash(DEMO_PASSWORD, 12);
    return DEMO_ACCOUNTS.map(({ role, ...conta }) => ({
        ...conta,
        role: perfis[role]._id,
        password,
        estado: 'ativo'
    }));
}

// Criar perfis e contas identificadas como demonstração.
const criarContas = async () => {
    const perfis = {};

    for (const dadosRole of roles) {
        perfis[dadosRole.nome] = await guardarRegisto(
            Role,
            'nome',
            dadosRole.nome,
            dadosRole
        );
    }

    let administrador;
    const contas = await prepararContasDemonstracao(perfis);

    for (const conta of contas) {
        const utilizador = await guardarRegisto(
            User,
            'email',
            conta.email,
            conta
        );

        if (conta.role.equals(perfis.administrador._id)) administrador = utilizador;
    }

    if (!administrador) {
        throw new Error('O arquivo de demonstração não contém um utilizador administrador.');
    }

    console.log(`${contas.length} contas de demonstração criadas/atualizadas.`);

    return administrador;
};

// Aplicar os conteúdos exportados, sem perder imagens, vídeos ou referências.
const criarMuseu = async () => {
    const dados = seedMuseuContent.museumconfigs[0];
    if (!dados) throw new Error('O export não contém a configuração do museu.');

    const { _id, ...campos } = dados;
    const museu = await MuseumConfig.findOneAndUpdate(
        {},
        { $set: campos },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    console.log('Configuração do museu atualizada.');
    return museu;
};

const criarSalas = async (administrador) => {
    const salas = await Promise.all(seedMuseuContent.rooms.map((dados) =>
        guardarPorId(Room, dados, { criadoPor: administrador._id })
    ));
    console.log(`${salas.length} salas criadas/atualizadas com as imagens do export.`);
    return salas;
};

const criarPontos = async (administrador) => {
    const pontos = await Promise.all(seedMuseuContent.pointofinterests.map((dados) =>
        guardarPorId(PointOfInterest, dados, { criadoPor: administrador._id })
    ));
    console.log(`${pontos.length} pontos criados/atualizados com imagens e media do export.`);
    return pontos;
};

const criarPercursos = async (administrador) => {
    const percursos = await Promise.all(seedMuseuContent.percursos.map((dados) =>
        guardarPorId(Percurso, { ...dados, estadoPublicacao: 'publicado' }, { criadoPor: administrador._id })
    ));
    console.log(`${percursos.length} percursos criados/atualizados.`);
    return percursos;
};

const criarDesafios = async (administrador) => {
    const desafios = await Promise.all(seedMuseuContent.challenges.map((dados) =>
        guardarPorId(Challenge, dados, { criadoPor: administrador._id })
    ));
    console.log(`${desafios.length} desafios criados/atualizados.`);
    return desafios;
};

const criarProdutos = async () => {
    const produtos = await Promise.all(seedMuseuContent.products.map((dados) =>
        guardarPorId(Product, dados)
    ));
    console.log(`${produtos.length} produtos criados/atualizados com categorias e imagens.`);
    return produtos;
};

const criarLayouts = async (administrador, pontos) => {
    const layoutsFonte = [...seedMuseuContent.layoutconfigs];
    const pontosComLayout = new Set(layoutsFonte.map((layout) => String(layout.pontoInteresse)));
    const modelos = ['imagem-destaque', 'imagem-texto'];

    for (const [indice, ponto] of pontos.slice(0, 2).entries()) {
        if (!pontosComLayout.has(String(ponto._id))) {
            layoutsFonte.push({
                pontoInteresse: ponto._id,
                modelo: modelos[indice],
                ordemSecoes: ['descricao', 'galeria', 'video', 'documentos'],
                secoesAtivas: ['galeria'],
                estadoPublicacao: 'publicado'
            });
        }
    }

    const layouts = await Promise.all(layoutsFonte.map((dados) => {
        const { _id, ...campos } = dados;
        return LayoutConfig.findOneAndUpdate(
            { pontoInteresse: campos.pontoInteresse },
            { $set: { ...campos, criadoPor: administrador._id } },
            { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
        );
    }));
    console.log(`${layouts.length} layouts de demonstração criados/atualizados.`);
    return layouts;
};

const criarQRCodes = async () => {
    const qrs = await Promise.all(seedMuseuContent.qrpointofinterests.map((dados) =>
        guardarPorId(QRPointOfInterest, dados)
    ));
    console.log(`${qrs.length} QR codes de pontos preservados.`);
    return qrs;
};

const dataRelativa = (diasAtras) => new Date(Date.now() - diasAtras * 24 * 60 * 60 * 1000);

async function criarAtividadeDemonstracao(percursos, produtos) {
    const sessoes = [];
    for (let indice = 0; indice < 14; indice += 1) {
        const dataInicio = dataRelativa(13 - indice);
        const tokenHash = crypto.createHash('sha256')
            .update(`museu-demo-sessao-${indice + 1}`)
            .digest('hex');
        const sessao = await VisitorSession.findOneAndUpdate(
            { tokenHash },
            {
                $setOnInsert: {
                    tokenHash,
                    ativa: false,
                    dataInicio,
                    ultimaAtividade: dataInicio,
                    expiresAt: new Date(dataInicio.getTime() + 24 * 60 * 60 * 1000),
                    dadosDemonstracao: true
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        sessoes.push(sessao);
    }

    const avaliacoes = [
        [5, 5, 'Visita de demonstração: conteúdos claros e interessantes.'],
        [4, 5, 'Visita de demonstração: percurso fácil de acompanhar.'],
        [5, 4, 'Visita de demonstração: gostei dos desafios.'],
        [4, 4, 'Visita de demonstração: experiência positiva.'],
        [3, 4, 'Visita de demonstração: gostaria de mais conteúdos.'],
        [5, 5, 'Visita de demonstração: experiência muito boa.']
    ];
    for (const [indice, [avaliacaoGeral, clarezaInformacao, comentario]] of avaliacoes.entries()) {
        await Satisfaction.findOneAndUpdate(
            { sessaoVisitante: sessoes[indice]._id },
            {
                $setOnInsert: {
                    sessaoVisitante: sessoes[indice]._id,
                    avaliacaoGeral,
                    clarezaInformacao,
                    comentario,
                    createdAt: sessoes[indice].dataInicio,
                    updatedAt: sessoes[indice].dataInicio,
                    dadosDemonstracao: true
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, timestamps: false }
        );
    }

    for (const [indice, percurso] of percursos.slice(0, 2).entries()) {
        await RouteCompletion.findOneAndUpdate(
            { sessaoVisitante: sessoes[indice + 6]._id, percurso: percurso._id },
            {
                $setOnInsert: {
                    sessaoVisitante: sessoes[indice + 6]._id,
                    percurso: percurso._id,
                    pontosObtidos: 20 + indice * 5,
                    dataConclusao: sessoes[indice + 6].dataInicio,
                    createdAt: sessoes[indice + 6].dataInicio,
                    updatedAt: sessoes[indice + 6].dataInicio,
                    dadosDemonstracao: true
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, timestamps: false }
        );
    }

    const produto = produtos[0];
    const estados = ['pago', 'em_preparacao', 'pronto', 'concluido'];
    for (let indice = 0; indice < estados.length; indice += 1) {
        const quantidade = indice + 1;
        const dataCriacao = dataRelativa(9 - indice * 2);
        const id = new mongoose.Types.ObjectId(`67f00000000000000000010${indice + 1}`);
        await Order.findOneAndUpdate(
            { _id: id },
            {
                $setOnInsert: {
                    sessaoVisitante: sessoes[indice + 8]._id,
                    cliente: {
                        nome: `Visitante de Demonstração ${indice + 1}`,
                        email: `visitante${indice + 1}@example.invalid`
                    },
                    produtos: [{
                        produto: produto._id,
                        nome: produto.nome,
                        precoUnitario: produto.preco,
                        quantidade,
                        subtotal: produto.preco * quantidade
                    }],
                    total: produto.preco * quantidade,
                    estado: estados[indice],
                    pagamento: {
                        tipo: 'simulado',
                        referencia: `DEMO-${indice + 1}`,
                        dataPagamento: dataCriacao
                    },
                    createdAt: dataCriacao,
                    updatedAt: dataCriacao,
                    dadosDemonstracao: true
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, timestamps: false }
        );
    }

    console.log('Atividade de demonstração: 14 visitas, 6 avaliações, 2 percursos concluídos e 4 encomendas.');
}

// Executar seed
const seedDemo = async () => {
    try {
        validarConteudoMinimo();
        const uri = validarDestinoDemonstracao(
            process.env.DEMO_MONGODB_URI,
            process.argv.slice(2)
        );
        await mongoose.connect(uri);

        console.log('\nA criar dados de demonstração...\n');

        const administrador = await criarContas();

        await criarMuseu();
        await criarSalas(administrador);
        const pontos = await criarPontos(administrador);
        const percursos = await criarPercursos(administrador);
        await criarDesafios(administrador);
        const produtos = await criarProdutos();
        await criarLayouts(administrador, pontos);
        await criarQRCodes();
        await criarAtividadeDemonstracao(percursos, produtos);

        console.log('\n================================');
        console.log('DADOS DE DEMONSTRAÇÃO CRIADOS!');
        console.log('================================');

        console.log('\nContas de demonstração: admin-demo, gestor-demo e utilizador-demo.');
        console.log('Password de demonstração: consulte o README do backend.');

    } catch (error) {
        console.error('\nErro ao criar dados de demonstração:');
        console.error(error);
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    }
};

if (require.main === module) seedDemo();

module.exports = {
    DEMO_ACCOUNTS,
    DEMO_DATABASE_NAME,
    DEMO_PASSWORD,
    prepararContasDemonstracao,
    validarConteudoMinimo,
    validarDestinoDemonstracao,
    seedDemo
};
