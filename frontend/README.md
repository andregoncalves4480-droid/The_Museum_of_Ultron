# Ultron Core — frontend

Interface React responsiva para o backoffice e o guia público do museu.

## Executar

1. Inicie o backend em `http://localhost:3000` (ver `../backend/README.md`).
2. Na pasta `frontend`, instale as dependências com `npm install`.
3. Execute `npm run dev` e abra o endereço indicado pelo Vite.

Durante o desenvolvimento, o Vite encaminha `/api` e `/images` para o backend.
O tema claro/escuro é controlado por contexto e a preferência fica guardada
neste dispositivo. Os visitantes não precisam de uma conta; o progresso,
mensagens e encomendas usam o token anónimo de visita.

## Verificação

- `npm run lint`
- `npm run build`

## Organização do código

Cada página tem uma pasta própria com o seu JSX e CSS:

- `src/features/auth/{LoginPage,RegisterPage,QRLoginPage}`: entrada, registo e sessão por QR.
- `src/features/account/ProfilePage`: perfil e alteração de password.
- `src/features/backoffice/{DashboardPage,ResourcePage,AccountsPage,MuseumPage,SatisfactionPage,MessagesPage}`: páginas de gestão.
- `src/features/guide`: guia, detalhe de ponto, visita, loja, desafios, satisfação e chat visitante.
- `src/features/common`: componentes e utilitários partilhados.
- `src/App.jsx`: composição, navegação e estado global da sessão e do carrinho.
- `src/styles`: estrutura global, componentes partilhados e regras responsivas.
- `src/services`, `src/config` e `src/context`: API, configuração e tema.
