
const mongoose = require('mongoose');
const Role = require('../models/Role');
const { validarDestinoDemonstracao } = require('./seedDemo');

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

const seedRoles = async () => {
    try {
        const uri = validarDestinoDemonstracao(
            process.env.DEMO_MONGODB_URI,
            process.argv.slice(2)
        );
        await mongoose.connect(uri);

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
        process.exitCode = 1;
    } finally {
        if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    }
};

if (require.main === module) seedRoles();

module.exports = { seedRoles };
