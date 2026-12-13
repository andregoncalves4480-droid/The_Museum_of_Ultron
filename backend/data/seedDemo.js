
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const connectDB = require('../config/db');

const Role = require('../models/Role');
const User = require('../models/User');
const MuseumConfig = require('../models/MuseumConfig');
const Room = require('../models/Room');
const PointOfInterest = require('../models/PointOfInterest');
const Percurso = require('../models/Percurso');
const Challenge = require('../models/Challenge');
const Product = require('../models/Product');
const VisitorSession = require('../models/VisitorSession');
const Satisfaction = require('../models/Satisfaction');
const Order = require('../models/Order');
const RouteCompletion = require('../models/RouteCompletion');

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
            'media:gerir',
            'rotas:editar',
            'desafios:editar',
            'layouts:editar'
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

// Criar perfis e contas de demonstração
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

    const password = await bcrypt.hash('MuseuDemo2026!', 12);

    const contas = [
        {
            nome: 'André Gonçalves',
            username: 'admin',
            email: 'admin@museu.pt',
            role: perfis.administrador._id
        },
        {
            nome: 'Gestor Demonstração',
            username: 'gestor',
            email: 'gestor@museu.pt',
            role: perfis.gestor._id
        },
        {
            nome: 'Utilizador Demonstração',
            username: 'utilizador',
            email: 'utilizador@museu.pt',
            role: perfis.utilizador._id
        }
    ];

    const utilizadores = {};

    for (const conta of contas) {
        utilizadores[conta.role.toString()] = await guardarRegisto(
            User,
            'email',
            conta.email,
            {
                ...conta,
                password,
                estado: 'ativo'
            }
        );
    }

    const administrador = await User.findOne({
        email: 'admin@museu.pt'
    });

    console.log('Contas de demonstração criadas/atualizadas.');

    return administrador;
};

// Criar configuração do museu
const criarMuseu = async () => {
    const museu = await MuseumConfig.findOneAndUpdate(
        {},
        {
            $set: {
                nome: 'Museu de Demonstração',
                descricao: 'Um espaço dedicado à história, cultura e património.',
                morada: 'Felgueiras, Portugal',
                telefone: '255 000 000',
                email: 'info@museu.pt',
                website: 'https://www.museu.pt',
                horario: 'Terça-feira a Domingo: 10:00 - 18:00',
                precoEntrada: 0,
                imagem: null
            }
        },
        {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true
        }
    );

    console.log('Museu criado/atualizado.');

    return museu;
};

// Criar salas
const criarSalas = async () => {
    const dadosSalas = [
        {
            nome: 'Sala de Arqueologia',
            descricao: 'Objetos e vestígios das primeiras comunidades.',
            piso: 0,
            estadoPublicacao: 'publicado'
        },
        {
            nome: 'Sala de Arte e Cultura',
            descricao: 'Peças artísticas e manifestações culturais.',
            piso: 1,
            estadoPublicacao: 'publicado'
        },
        {
            nome: 'Sala de História',
            descricao: 'Documentos e objetos que contam a história local.',
            piso: 2,
            estadoPublicacao: 'publicado'
        }
    ];

    const salas = [];

    for (const dados of dadosSalas) {
        salas.push(
            await guardarRegisto(Room, 'nome', dados.nome, dados)
        );
    }

    console.log('3 salas criadas/atualizadas.');

    return salas;
};

// Criar pontos de interesse
const criarPontos = async (salas, administrador) => {
    const dadosPontos = [
        {
            titulo: 'Artefactos Pré-Históricos',
            descricao: 'Ferramentas e objetos utilizados pelas primeiras comunidades humanas.',
            categoria: 'Arqueologia',
            sala: salas[0]._id
        },
        {
            titulo: 'Cerâmica Antiga',
            descricao: 'Peças de cerâmica utilizadas no quotidiano das comunidades antigas.',
            categoria: 'Arqueologia',
            sala: salas[0]._id
        },
        {
            titulo: 'Pintura Tradicional',
            descricao: 'Obras que representam tradições e costumes da região.',
            categoria: 'Arte',
            sala: salas[1]._id
        },
        {
            titulo: 'Escultura Histórica',
            descricao: 'Esculturas que representam diferentes períodos artísticos.',
            categoria: 'Arte',
            sala: salas[1]._id
        },
        {
            titulo: 'Documentos Históricos',
            descricao: 'Registos documentais que testemunham acontecimentos do passado.',
            categoria: 'História',
            sala: salas[2]._id
        },
        {
            titulo: 'Objetos do Quotidiano',
            descricao: 'Objetos utilizados pelas populações em diferentes épocas.',
            categoria: 'História',
            sala: salas[2]._id
        }
    ];

    const pontos = [];

    for (const dados of dadosPontos) {
        pontos.push(
            await guardarRegisto(
                PointOfInterest,
                'titulo',
                dados.titulo,
                {
                    ...dados,
                    imagem: null,
                    documentos: [],
                    video: null,
                    criadoPor: administrador._id,
                    estadoPublicacao: 'publicado'
                }
            )
        );
    }

    console.log('6 pontos de interesse criados/atualizados.');

    return pontos;
};

// Criar percursos
const criarPercursos = async (pontos, administrador) => {
    const dadosPercursos = [
        {
            nome: 'Percurso Arqueológico',
            descricao: 'Descubra os vestígios arqueológicos e as primeiras comunidades.',
            duracaoEstimada: 30,
            pontosInteresse: [
                pontos[0]._id,
                pontos[1]._id
            ],
            estadoPublicacao: 'publicado',
            criadoPor: administrador._id
        },
        {
            nome: 'Percurso Histórico e Cultural',
            descricao: 'Explore a arte, a cultura e a história através das coleções.',
            duracaoEstimada: 45,
            pontosInteresse: [
                pontos[2]._id,
                pontos[3]._id,
                pontos[4]._id,
                pontos[5]._id
            ],
            estadoPublicacao: 'publicado',
            criadoPor: administrador._id
        }
    ];

    const percursos = [];

    for (const dados of dadosPercursos) {
        percursos.push(
            await guardarRegisto(
                Percurso,
                'nome',
                dados.nome,
                dados
            )
        );
    }

    console.log('2 percursos criados/atualizados.');

    return percursos;
};

// Criar desafios
const criarDesafios = async (pontos, administrador) => {
    const dadosDesafios = [
        {
            pergunta: 'Para que eram utilizados os artefactos pré-históricos?',
            opcoes: [
                'Para atividades do quotidiano',
                'Para comunicação digital',
                'Para transporte aéreo'
            ],
            respostaCorreta: 0,
            pontos: 10,
            pontoInteresse: pontos[0]._id
        },
        {
            pergunta: 'Qual era uma das principais utilizações da cerâmica antiga?',
            opcoes: [
                'Armazenar alimentos e líquidos',
                'Construir computadores',
                'Produzir eletricidade'
            ],
            respostaCorreta: 0,
            pontos: 10,
            pontoInteresse: pontos[1]._id
        },
        {
            pergunta: 'O que representa a pintura tradicional?',
            opcoes: [
                'Apenas acontecimentos futuros',
                'Tradições e costumes',
                'Instruções tecnológicas'
            ],
            respostaCorreta: 1,
            pontos: 15,
            pontoInteresse: pontos[2]._id
        },
        {
            pergunta: 'Qual é a importância dos documentos históricos?',
            opcoes: [
                'Registar e testemunhar acontecimentos',
                'Substituir todas as obras de arte',
                'Criar objetos de cerâmica'
            ],
            respostaCorreta: 0,
            pontos: 15,
            pontoInteresse: pontos[4]._id
        }
    ];

    for (const dados of dadosDesafios) {
        await guardarRegisto(
            Challenge,
            'pergunta',
            dados.pergunta,
            {
                ...dados,
                criadoPor: administrador._id,
                estadoPublicacao: 'publicado'
            }
        );
    }

    console.log('4 desafios criados/atualizados.');
};

// Criar produtos
const criarProdutos = async () => {
    const dadosProdutos = [
        {
            nome: 'Postal do Museu',
            descricao: 'Postal ilustrado com uma imagem do museu.',
            preco: 2.50,
            stock: 100,
            imagem: null,
            estadoPublicacao: 'publicado'
        },
        {
            nome: 'Livro de História',
            descricao: 'Livro sobre a história e o património da região.',
            preco: 12.50,
            stock: 30,
            imagem: null,
            estadoPublicacao: 'publicado'
        },
        {
            nome: 'Caneca do Museu',
            descricao: 'Caneca comemorativa com identificação do museu.',
            preco: 7.50,
            stock: 50,
            imagem: null,
            estadoPublicacao: 'publicado'
        },
        {
            nome: 'Íman de Coleção',
            descricao: 'Íman comemorativo para recordar a visita.',
            preco: 3.50,
            stock: 75,
            imagem: null,
            estadoPublicacao: 'publicado'
        }
    ];

    const produtos = [];
    for (const dados of dadosProdutos) {
        produtos.push(await guardarRegisto(
            Product,
            'nome',
            dados.nome,
            dados
        ));
    }

    console.log('4 produtos criados/atualizados.');
    return produtos;
};

// Criar atividade suficiente para demonstrar satisfação, encomendas e indicadores.
const criarAtividadeDemonstracao = async (percursos, desafios, produtos) => {
    const sessoes = [];
    for (let indice = 1; indice <= 5; indice += 1) {
        sessoes.push(await guardarRegisto(VisitorSession, 'tokenHash', `demo-session-${indice}`, {
            tokenHash: `demo-session-${indice}`,
            ativa: true,
            dataInicio: new Date(Date.now() - indice * 86400000),
            ultimaAtividade: new Date(Date.now() - indice * 3600000),
            expiresAt: new Date(Date.now() + 30 * 86400000)
        }));
    }

    const avaliacoes = [
        [5, 5, 'Visita muito clara e interessante.'],
        [4, 5, 'Boa experiência para toda a família.'],
        [5, 4, 'Os desafios tornaram a visita mais envolvente.']
    ];
    for (let indice = 0; indice < avaliacoes.length; indice += 1) {
        const [avaliacaoGeral, clarezaInformacao, comentario] = avaliacoes[indice];
        await guardarRegisto(Satisfaction, 'sessaoVisitante', sessoes[indice]._id, {
            sessaoVisitante: sessoes[indice]._id,
            avaliacaoGeral,
            clarezaInformacao,
            comentario
        });
    }

    for (let indice = 0; indice < 3; indice += 1) {
        const produto = produtos[indice];
        await guardarRegisto(Order, 'sessaoVisitante', sessoes[indice]._id, {
            sessaoVisitante: sessoes[indice]._id,
            cliente: { nome: ['Joana Costa', 'Miguel Silva', 'Ana Matos'][indice], email: `demo${indice + 1}@museu.pt` },
            produtos: [{ produto: produto._id, nome: produto.nome, precoUnitario: produto.preco, quantidade: 1, subtotal: produto.preco }],
            total: produto.preco,
            estado: ['pago', 'pronto', 'concluido'][indice],
            pagamento: { tipo: 'simulado', referencia: `DEMO-${indice + 1}`, dataPagamento: new Date(Date.now() - (indice + 1) * 86400000) }
        });
    }

    for (let indice = 0; indice < 2; indice += 1) {
        await guardarRegisto(RouteCompletion, 'sessaoVisitante', sessoes[indice]._id, {
            sessaoVisitante: sessoes[indice]._id,
            percurso: percursos[indice]._id,
            pontosObtidos: 20 + indice * 10,
            dataConclusao: new Date(Date.now() - (indice + 1) * 86400000)
        });
    }
    console.log('Atividade de demonstração criada/atualizada.');
};

// Executar seed
const seedDemo = async () => {
    try {
        await connectDB();

        console.log('\nA criar dados de demonstração...\n');

        const administrador = await criarContas();

        await criarMuseu();

        const salas = await criarSalas();

        const pontos = await criarPontos(
            salas,
            administrador
        );

        const percursos = await criarPercursos(
            pontos,
            administrador
        );

        await criarDesafios(
            pontos,
            administrador
        );

        const produtos = await criarProdutos();
        await criarAtividadeDemonstracao(percursos, [], produtos);

        console.log('\n================================');
        console.log('DADOS DE DEMONSTRAÇÃO CRIADOS!');
        console.log('================================');

        console.log('\nContas de acesso:');
        console.log('Administrador: admin@museu.pt');
        console.log('Gestor: gestor@museu.pt');
        console.log('Utilizador: utilizador@museu.pt');
        console.log('Palavra-passe: MuseuDemo2026!');

    } catch (error) {
        console.error('\nErro ao criar dados de demonstração:');
        console.error(error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

seedDemo();
