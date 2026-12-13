
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Role = require('../models/Role');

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

const seedRoles = async () => {
    try {
        await connectDB();

        for (const dadosRole of roles) {
            await Role.findOneAndUpdate(
                { nome: dadosRole.nome },
                { $set: dadosRole },
                { upsert: true, new: true }
            );

            console.log(`Perfil "${dadosRole.nome}" criado/atualizado.`);
        }

        console.log('\nPerfis configurados com sucesso!');
    } catch (error) {
        console.error('Erro ao configurar os perfis:', error.message);
    } finally {
        await mongoose.disconnect();
    }
};

seedRoles();
