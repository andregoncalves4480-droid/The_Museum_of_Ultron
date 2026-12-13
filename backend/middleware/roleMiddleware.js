
const verificarTipo = (...tiposPermitidos) => {
    return (req, res, next) => {

        // Verificar se existe um utilizador autenticado
        if (!req.utilizador) {
            return res.status(401).json({
                mensagem: 'Utilizador não autenticado.'
            });
        }

        // Obter o perfil do utilizador
        const roleUtilizador = req.utilizador.role;

        // Verificar se o perfil tem autorização
        if (!tiposPermitidos.includes(roleUtilizador)) {
            return res.status(403).json({
                mensagem: 'Não tens permissões para aceder a esta funcionalidade.'
            });
        }

        next();
    };
};

module.exports = verificarTipo;
