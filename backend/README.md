# Museu — backend

API Node.js, Express e MongoDB organizada por modelos, controladores e rotas.

## Executar localmente

1. Instale e inicie o MongoDB local, ou configure `MONGODB_URI`.
2. Crie `backend/.env` com `JWT_SECRET` (segredo aleatório), `JWT_EXPIRES_IN`
   (por exemplo `1d`) e, opcionalmente, `PORT` e `MONGODB_URI`.
3. Na pasta `backend`, execute `npm install` e `npm start`.
4. Para inserir os dados de demonstração, execute
   `node data/seedDemo.js`.

O frontend usa o endpoint `http://localhost:3000` através do proxy do Vite.
As imagens carregadas ficam sob `backend/images/`.

## API e testes

- Documentação OpenAPI 3.0: `http://localhost:3000/api-docs/openapi.json`
- Atalho da documentação: `http://localhost:3000/api-docs`
- Testes: `npm test`

Contas criadas pelo seed (password comum: `MuseuDemo2026!`):

| Perfil | Username | Email |
| --- | --- | --- |
| Administrador | `admin` | `admin@museu.pt` |
| Gestor | `gestor` | `gestor@museu.pt` |
| Utilizador | `utilizador` | `utilizador@museu.pt` |
