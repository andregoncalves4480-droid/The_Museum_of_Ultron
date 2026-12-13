const config = {
    db: 'mongodb://localhost:27017/museu',
    secret: 'museu_secret_key',
    expiresPassword: 86400,
    saltRounds: 10
};

module.exports = config;
