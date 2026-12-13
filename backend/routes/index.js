const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const adminRoutes = require('./adminRoutes');
const visitorSessionRoutes = require('./visitorSessionRoutes');
const museumConfigRoutes = require('./museumConfigRoutes');
const roomRoutes = require('./roomRoutes');
const pointOfInterestRoutes = require('./pointOfInterestRoutes');
const percursoRoutes = require('./percursoRoutes');
const layoutConfigRoutes = require('./layoutConfigRoutes');
const challengeRoutes = require('./challengeRoutes');
const visitorProgressRoutes = require('./visitorProgressRoutes');
const productRoutes = require('./productRoutes');
const orderRoutes = require('./orderRoutes');
const satisfactionRoutes = require('./satisfactionRoutes');
const visitorMessageRoutes = require('./visitorMessageRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const { consultarImagem } = require('../controllers/mediaController');

function mountRoutes(app) {
    app.get('/api/media/:id', consultarImagem);
    app.use('/api/auth', authRoutes);
    app.use('/api/users', userRoutes);
    app.use('/api/admin', adminRoutes);
    app.use('/api/visitors', visitorSessionRoutes);
    app.use('/api/museum', museumConfigRoutes);
    app.use('/api/rooms', roomRoutes);
    app.use('/api/points-of-interest', pointOfInterestRoutes);
    app.use('/api/percursos', percursoRoutes);
    app.use('/api/layouts', layoutConfigRoutes);
    app.use('/api/challenges', challengeRoutes);
    app.use('/api/visitor-progress', visitorProgressRoutes);
    app.use('/api/products', productRoutes);
    app.use('/api/orders', orderRoutes);
    app.use('/api/satisfaction', satisfactionRoutes);
    app.use('/api/messages', visitorMessageRoutes);
    app.use('/api/dashboard', dashboardRoutes);
}

module.exports = mountRoutes;
