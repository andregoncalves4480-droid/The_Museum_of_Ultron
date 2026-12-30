# Ultron Core — frontend

Interface React responsiva para o backoffice e o guia público do museu.

## Executar

1. Inicie o backend em `http://localhost:3000` (ver `../backend/README.md`).
2. Na pasta `frontend`, instale as dependências com `npm install`.
3. Execute `npm run dev` e abra o endereço indicado pelo Vite.

Durante o desenvolvimento, o Vite encaminha `/api` e `/images` para o backend.
Também encaminha `/socket.io` para o mesmo servidor para suportar o chat em
tempo real. Se a API estiver noutra origem, define `VITE_API_URL` com a origem
base do backend; configura a origem do frontend em `FRONTEND_URL` no backend.
O tema claro/escuro é controlado por contexto e a preferência fica guardada
neste dispositivo. Os visitantes não precisam de uma conta; o progresso,
mensagens e encomendas usam o token anónimo de visita.

## Loja e chat

A loja permite pesquisar produtos por nome, filtrar por categoria e intervalo
de preço, ordenar por nome ou preço e navegar pelos resultados paginados. O
carrinho permite alterar/remover quantidades e limita cada artigo ao stock
apresentado; o backend volta a validar e reservar o stock durante o checkout.
O componente principal da loja está em TSX, com tipos explícitos para produtos,
carrinho, filtros e callbacks. O resto do frontend pode continuar em JavaScript,
como configurado em `tsconfig.json` com `allowJs`.

O histórico de mensagens continua guardado e consultado pela API REST. Novas
mensagens chegam pelo evento Socket.IO `chat:message`, autenticado com o token
de colaborador ou de visita. O visitante recebe apenas mensagens da sua
sessão; a equipa recebe mensagens de visitantes no backoffice. As encomendas
continuam a ser verificadas por REST a cada 15 segundos, incluindo o estado
`pronto`. Em desenvolvimento, o Socket.IO usa HTTP long-polling pelo proxy do
Vite; na build de produção mantém a negociação de transporte padrão.

## Verificação

- `npm run lint`
- `npm run build`
- `npm run typecheck` (verificação TypeScript sem emitir ficheiros)
- `npm test` (testes da loja, notificações, uploads, URLs de imagens/documentos e helpers de dados do backoffice)

## Organização do código

As páginas ficam agrupadas por perfil e área:

- `src/pages/admin`: dashboard, configuração do museu, contas, satisfação e mensagens.
- `src/pages/staff`: salas, pontos, percursos, desafios, layouts, produtos e encomendas.
- `src/pages/public/auth`: login, registo, recuperação da password e login por QR.
- `src/pages/public/visitor`: guia, salas, pontos, percursos, loja, desafios, satisfação e chat.
- `src/pages/user`: perfil e alterações da conta.
- `src/components/common`: componentes e utilitários partilhados.
- `src/App.jsx`: navegação, sessão, carrinho e avisos globais, incluindo notificações do chat.
- `src/services/realtimeSocket.js`: ligação autenticada do chat Socket.IO.
- `src/styles`, `src/services`, `src/config` e `src/context`: estilos, pedidos à API, configuração e tema.
