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

As notificações usam polling REST a cada 15 segundos, em qualquer ecrã do
backoffice e do guia com uma sessão de visita ativa. O primeiro pedido serve
para sincronizar o estado atual; avisos aparecem quando uma mensagem, encomenda,
resposta da equipa ou estado `pronto` surge depois dessa sincronização. Se o
serviço estiver indisponível, a interface mostra um aviso e volta a tentar na
consulta seguinte. O texto da conversa não é transmitido por Socket.IO.

## Verificação

- `npm run lint`
- `npm run build`
- `npm test` (testes do detetor de notificações)

## Organização do código

As páginas ficam agrupadas por perfil e área:

- `src/pages/admin`: dashboard, configuração do museu, contas, satisfação e mensagens.
- `src/pages/staff`: salas, pontos, percursos, desafios, layouts, produtos e encomendas.
- `src/pages/public/auth`: login, registo, recuperação da password e login por QR.
- `src/pages/public/visitor`: guia, salas, pontos, percursos, loja, desafios, satisfação e chat.
- `src/pages/user`: perfil e alterações da conta.
- `src/components/common`: componentes e utilitários partilhados.
- `src/App.jsx`: navegação, sessão, carrinho e avisos globais, incluindo notificações do chat.
- `src/styles`, `src/services`, `src/config` e `src/context`: estilos, pedidos à API, configuração e tema.
