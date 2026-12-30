# Relatório — Plataforma digital do Museu

**Unidade curricular:** Programação Web Avançada  
**Estudante(s):** [preencher nome(s) e número(s)]  
**Ano letivo:** 2026/2027  
**Data:** 29 de dezembro de 2026

> Os conteúdos da seed são de demonstração. Os nomes, contas, visitas,
> avaliações e encomendas sintéticas são identificados como tal. A origem e as
> condições de utilização de alguns conteúdos e imagens continuam por confirmar;
> ver a secção 3.9.

## 1. Introdução

O trabalho implementa uma plataforma web para gestão de um museu e apoio à
visita. O problema proposto no enunciado junta um backoffice de gestão a um guia
público móvel. O visitante consulta salas, peças e percursos, lê QR codes,
regista progresso, responde a desafios, avalia a visita, conversa com a equipa
e faz uma encomenda de levantamento.

Os objetivos são disponibilizar estes fluxos numa aplicação React, proteger as
operações na API Node.js, guardar os dados em MongoDB e criar registos que
permitam demonstrar os indicadores. O âmbito implementado corresponde a um
museu.

## 2. Mockups

Os mockups abaixo vieram da pasta `mockups` existente junto ao projeto. A
autoria e a ferramenta de desenho devem ser preenchidas pelo(s) estudante(s).

### Acesso, gestão e conteúdos

![Login do backoffice](mockups/login.png)

![Dashboard de gestão](mockups/dashboard.png)

![Configuração do layout](mockups/layout.png)

![Backoffice responsivo em telemóvel](mockups/backoffice-mobile.png)

### Guia, visita e loja

![Entrada e retoma da visita](mockups/guia-visita.png)

![Ponto de interesse público](mockups/ponto-publico.png)

![Resumo de progresso e distinção](mockups/progresso.png)

![Catálogo da loja](mockups/loja.png)

Os mockups mostram ecrãs de desktop e um exemplo responsivo do backoffice. A
validação visual manual em browser não foi concluída nesta revisão.

## 3. Implementação

### Matriz de conformidade com o enunciado

| Requisito | Estado | Análise |
| --- | --- | --- |
| Tema e autenticação | ✅ Implementado em código | Tema claro/escuro, contexto, persistência local, login/logout, perfil/password, registo pendente, sessão JWT e QR. Os testes cobrem login e autorização; o fluxo com MongoDB não foi executado nesta máquina. |
| Gestão do museu, salas, pontos e media | ✅ Implementado em código | CRUD, pesquisa, filtros, ordenação, paginação, estados de publicação e media. A API protege rascunhos. O Utilizador cria/edita os próprios rascunhos de sala, ponto, percurso, desafio e layout. |
| QR de ponto | ✅ Implementado em código | Geração e consulta no backoffice; o guia abre o ponto e a API recusa o acesso público a pontos em rascunho. Testes cobrem ponto publicado e rascunho. |
| Percursos e layouts | ✅ Implementado em código | Percursos ordenados, dois modelos, secções configuráveis e pré-visualização. A seed define pelo menos dois percursos publicados e cria layouts; a base não foi semeada nesta revisão. |
| Guia e gamificação | ✅ Implementado em código | Visitas explícitas, progresso, desafios, pontuação e distinções. Há índice único e teste de tentativa duplicada. |
| Satisfação | ✅ Implementado em código | Classificações 1–5, comentário opcional, uma resposta por sessão e consulta administrativa. A seed prepara avaliações sintéticas, ainda não carregadas na base local. |
| Loja e encomendas | ✅ Implementado em código | Checkout simulado, preço consultado na API, validação e reserva concorrente de stock, estados e histórico. Testes cobrem stock indisponível e compra válida. A seed prepara quatro encomendas sintéticas. |
| Chat e notificações | 🟡 Implementado com polling | O chat guarda histórico e mostra avisos. REST verifica novos eventos a cada 15 segundos em todos os ecrãs relevantes. O frontend não consome Socket.IO; não é uma notificação instantânea e não foi verificada em browser. |
| Dashboards | 🟡 Implementado; demonstração por executar | Totais, médias, filtros e evolução estão no código. A seed prepara visitas, percursos concluídos, avaliações e encomendas; não foi executada por falta de acesso ao MongoDB local. |
| MVC, autorização e validações | ✅ Implementado em código | Rotas, controladores e modelos separados; os perfis são aplicados pela API, com validação nos fluxos principais. |
| Swagger/OpenAPI | 🟡 Revisto nos fluxos principais | 81 caminhos e 103 operações; os contratos de autenticação, conteúdo publicado, desafios, satisfação e encomendas têm parâmetros, exemplos e erros específicos. Algumas respostas CRUD restantes continuam a usar o esquema genérico `Resposta`. |
| Testes | 🟡 Backend coberto; demonstração visual pendente | Os testes cobrem autenticação/permissões, conteúdo publicado, duplicação de pontuação e stock/encomendas. O frontend tem testes da lógica de notificações, mas não testes React com Vitest nem demonstração manual. |
| Entrega, fontes e backup | 🟡 Evidência pendente | O relatório está incluído. A origem/licença de alguns recursos precisa de confirmação. Não há dump MongoDB; não foi possível confirmar se a configuração usa Atlas ou MongoDB local. |

**Conclusão da revisão:** a implementação cobre a maioria dos requisitos
funcionais e técnicos em código. Não consigo confirmar a entrega como 100%
verificada enquanto faltarem a demonstração com a base ativa, a validação
manual dos fluxos no browser e a confirmação das fontes/condições de utilização.

### 3.1. Perfis e permissões

| Perfil | Operações principais | Limites aplicados pela API |
| --- | --- | --- |
| Administrador | Configuração do museu, contas, permissões e restantes operações de gestão | A API permite todas as operações de gestão |
| Gestor | Salas, pontos, percursos, desafios, produtos, encomendas, publicação, layouts, satisfação e dashboard | Não gere contas nem a configuração reservada ao administrador |
| Utilizador | Cria/edita salas, pontos, percursos, desafios e layouts; carrega media; responde a mensagens | Os seus conteúdos ficam em rascunho; só pode editar os próprios rascunhos; não publica, elimina conteúdos, gere contas, produtos ou encomendas |
| Visitante | Guia, visita anónima, progresso, desafios, satisfação, mensagens e loja | Usa token de visita próprio; não recebe permissões de backoffice |

As permissões são verificadas em middleware e rotas, por exemplo
`backend/routes/roomRoutes.js`, `pointOfInterestRoutes.js`,
`percursoRoutes.js`, `challengeRoutes.js`, `layoutConfigRoutes.js`,
`orderRoutes.js`, `satisfactionRoutes.js` e `adminRoutes.js`. O perfil
Utilizador só consulta salas publicadas e os próprios rascunhos.

### 3.2. Base de dados

Os modelos Mongoose ficam em `backend/models/`. As relações e restrições
principais são:

```mermaid
erDiagram
  ROLE ||--o{ USER : atribui
  ROOM ||--o{ POINT_OF_INTEREST : contem
  PERCURSO }o--|{ POINT_OF_INTEREST : inclui
  POINT_OF_INTEREST ||--o| LAYOUT_CONFIG : apresenta
  POINT_OF_INTEREST ||--o{ CHALLENGE : associa
  POINT_OF_INTEREST ||--o| QR_POINT_OF_INTEREST : identifica
  VISITOR_SESSION ||--o{ POINT_VISIT : regista
  VISITOR_SESSION ||--o{ CHALLENGE_ATTEMPT : responde
  VISITOR_SESSION ||--o{ ROUTE_COMPLETION : conclui
  PERCURSO ||--o{ ROUTE_COMPLETION : distingue
  VISITOR_SESSION ||--o| SATISFACTION : avalia
  VISITOR_SESSION ||--o{ ORDER : encomenda
  PRODUCT ||--o{ ORDER : integra
  VISITOR_SESSION ||--o{ VISITOR_MESSAGE : conversa
```

Um percurso guarda uma sequência ordenada de pontos. As visitas e respostas
usam índices únicos por sessão e ponto/desafio. A satisfação permite uma
resposta por sessão. As encomendas guardam uma fotografia do nome e preço dos
produtos no momento da compra. A seed de demonstração marca sessões, avaliações,
conclusões e encomendas sintéticas com `dadosDemonstracao`; não elimina dados
existentes. As sessões históricas ficam inativas e só servem para os
indicadores; a visita interativa começa com uma sessão nova.

### 3.3. Backend, MVC e API

As rotas encaminham pedidos para controladores; os modelos definem relações e
validações. A organização está em `backend/routes/`, `backend/controllers/` e
`backend/models/`. A API inclui autenticação JWT, passwords com bcrypt,
permissões por perfil, sessões anónimas com tokens guardados como hash e
revogação de tokens. Uploads e armazenamento de imagem/documento/vídeo ficam em
`backend/middleware/uploads.js` e `backend/utils/`.

O documento Swagger 2.0 está em `backend/docs/openapi.json` e é servido em
`/api-docs`. Foram revistos os exemplos de autenticação, os dois tipos de token,
os limites da paginação e os erros de login, desafio, stock e alteração
concorrente de encomenda. A API tem 81 caminhos e 103 operações documentadas.

### 3.4. Frontend

O React organiza o backoffice em `frontend/src/pages/admin/` e
`frontend/src/pages/staff/`, e o guia em `frontend/src/pages/public/visitor/`.
`frontend/src/App.jsx` gere a navegação por hash, sessões, carrinho e avisos.
O tema é controlado por `ThemeContext` e guardado em `localStorage`.

As notificações usam polling REST em todos os ecrãs relevantes: dashboard,
conteúdos, mensagens, encomendas e restante backoffice; no guia, funcionam
quando a sessão anónima está ativa. A consulta repete-se a cada 15 segundos.
O primeiro resultado sincroniza o estado e não cria avisos antigos. Depois,
mensagens novas, encomendas novas, respostas e transições para `pronto` geram
toasts. O visitante só consulta os seus próprios pedidos. O servidor tem
Socket.IO, mas o frontend não o consome; os controladores não enviam dados
privados em eventos globais.

### 3.5. Funcionalidades

- Login e logout, expiração/revogação, perfil, atualização de password, registo
  pendente e login por QR.
- Configuração do museu, salas e pontos com pesquisa, filtros, ordenação e
  paginação; imagens, PDFs e vídeos; publicação controlada na API.
- QR de ponto abre a vista pública do ponto. Conteúdo em rascunho não é
  devolvido ao visitante.
- Percursos ordenados, dois modelos de layout, secções configuráveis e
  pré-visualização no backoffice.
- Visita anónima, registo explícito de pontos, desafios de escolha múltipla,
  pontuação sem repetição e distinção de percurso.
- Satisfação com classificações de 1 a 5 e comentário opcional.
- Loja com pagamento simulado, preço consultado no servidor, reserva
  concorrente de stock e estados de encomenda.
- Chat com histórico e avisos por polling.
- Dashboard com visitas, percursos concluídos, satisfação, encomendas, média e
  evolução por período.

### 3.6. Testes e resultados

Os testes do backend usam `node:test` e mocks dos modelos. Os testes do frontend
validam o detetor de avisos usado pelo App.

| Verificação | Cenários cobertos | Resultado nesta revisão |
| --- | --- | --- |
| Backend | Login; bloqueio de perfil; permissões de colaborador; ponto publicado/rascunho; resposta duplicada; validação e disponibilidade de stock; compra válida; mudança para pronta; hash das três contas de demonstração; proteção da seed; chat; Swagger | 21 testes passaram |
| Frontend | Estado inicial sem aviso; aviso de mensagem/encomenda nova; resposta e encomenda pronta; ausência de duplicados e de avisos falsos após falha transitória | 3 testes passaram |
| Lint | ESLint do frontend | `npm run lint` passou |
| Build | Build de produção do frontend | `npm run build` passou; bundle principal de 590,09 kB e aviso acima de 500 kB |
| Browser e MongoDB | Fluxos completos com uma base de demonstração ativa | Não verificados nesta revisão |

Os testes não medem cobertura percentual. Os testes do frontend são testes de
lógica do serviço de notificações, não testes de componentes com Vitest e React
Testing Library. Estas bibliotecas são usadas no projeto base das aulas, mas o
registry npm não estava acessível neste ambiente para as instalar. O bloqueio
foi `ENOTFOUND registry.npmjs.org`.

### 3.7. Dificuldades e limitações

- A aplicação e os testes automatizados podem ser verificados sem MongoDB; a
  seed e os fluxos completos no browser precisam de MongoDB local.
- A seed não foi executada durante esta revisão. Foi protegida para aceitar
  apenas `DEMO_MONGODB_URI` local com base `museu-demo` e a opção explícita
  `--confirmar-base-local-demo`.
- A verificação local de MongoDB foi somente de leitura, mas a ligação a
  `127.0.0.1:27017` foi bloqueada pelo ambiente com `EPERM`; por isso não foi
  possível confirmar se a base existe, executar a seed ou testar os fluxos
  ligados ao banco.
- Não foi criado backup. O enunciado dispensa o dump se for usado MongoDB Atlas;
  para MongoDB local, o backend README documenta `mongodump` e `mongorestore`.
- Fontes e condições de utilização de conteúdo, imagens, vídeos e mockups não
  estão registadas na origem. A entrega depende da confirmação descrita na
  secção 3.9.
- O frontend está em JavaScript/JSX. TypeScript foi abordado nas aulas e é
  valorizado, mas não é requisito obrigatório.
- A build atual assinala um bundle principal de cerca de 590 kB, acima do
  limite de aviso de 500 kB do Vite. O bundle continua a executar; uma melhoria
  futura é dividir ecrãs por carregamento dinâmico.

### 3.8. Ferramentas, aulas e padrões usados

| Tecnologia/padrão | Evidência nos materiais das aulas | No projeto Museu |
| --- | --- | --- |
| Node.js, Express, MVC e Mongoose | `Aulas/Práticas/PWA_FullStack_MVC/PWA_BACKEND_BASE/` contém `server/`, `data/`, `router.js`, schemas e serviços; fichas práticas MVC | `backend/routes/`, `controllers/` e `models/` |
| React, Context e hooks | Projeto base em `PWA_FRONTEND_BASE/src/contexts/UsersProvider/`; `Aulas/Teóricas/Aula5.pdf` e `Aulas/Práticas/PWA_FullStack_MVC/Aula5.pdf` sobre `useContext` | `frontend/src/context/ThemeContext.jsx` e componentes React |
| JWT e bcrypt | `PWA_BACKEND_BASE/data/users/service.js` usa JWT e bcrypt | `backend/controllers/authController.js` |
| QR Code | `Aulas/Práticas/PWA_FullStack_MVC/Aula6.pdf` e componentes `QrcodeCreate`/`QrcodeRead` do base | QR de login e pontos, controladores em `backend/controllers/qr*Controller.js` |
| Socket.IO | `Aulas/Práticas/PWA_FullStack_MVC/Aula8.pdf`, `PWA_BACKEND_BASE/index.js` e `PWA_FRONTEND_BASE/src/socket/socket.js` | Servidor em `backend/index.js`; a notificação entregue usa polling REST |
| Swagger | `Aula 13 - Swagger1.pdf` e `PWA_BACKEND_BASE/doc/api.json` | `backend/docs/openapi.json`, servido com Swagger UI |
| Upload de media | `Aulas/Teóricas/Aula6 - Media Web.pdf` e `PWA_BACKEND_BASE/middleware/uploads.js` | `backend/middleware/uploads.js`, `utils/documentStorage.js`, `utils/videoStorage.js` |
| Vitest, React Testing Library e jsdom | `Aulas/Práticas/PWA_FullStack_MVC/Aula9.pdf`, `Aula 10 - Parte Prática - Tests - 2nd Part (2).pdf`; testes `*.test.jsx` no base | Não instalados no projeto atual; os testes adicionados usam `node:test` e cobrem a lógica de notificações |
| React Router | `PWA_FRONTEND_BASE/src/App.jsx` usa `createBrowserRouter` e `RouterProvider` | `frontend/src/App.jsx` mantém navegação própria por hash e histórico do browser |
| TypeScript | `Aula12 - TypeScript (1).pdf`; o base contém componentes `.tsx` | Não usado; aplicação está em `.js`/`.jsx` |

#### Técnicas próprias ou não encontradas nos exemplos consultados

- `node:test` é a API nativa de testes usada pelo backend; as fichas consultadas
  ensinam Vitest.
- A revogação de JWT usa `crypto`, hash SHA-256 e `RevokedToken` com expiração
  TTL (`backend/models/RevokedToken.js`). Não encontrei este fluxo nos exemplos
  do projeto base.
- A reserva de stock usa `findOneAndUpdate` condicionado a `$gte` e `$inc`, com
  reposição se a criação da encomenda falha (`backend/controllers/orderController.js`).
  Não encontrei o padrão de reserva concorrente nas fichas consultadas.
- Os dashboards usam pipelines de agregação MongoDB, por exemplo em
  `backend/controllers/dashboardController.js`. Não encontrei agregações nos
  exemplos de código prático consultados.
- A navegação por `hashchange` e `history` é própria; o projeto base usa React
  Router.
- Os toasts são componentes locais do projeto. As aulas mostram `react-toastify`,
  mas o pacote não está declarado no frontend.

### 3.9. Fontes e condições de utilização

Não atribuí licenças sem evidência. Os caminhos abaixo existem no projeto, mas
os respetivos ficheiros não registam origem, autoria ou termos suficientes para
confirmar redistribuição.

| Recurso | Localização | O que foi possível confirmar | Estado |
| --- | --- | --- | --- |
| Texto e dados ilustrativos | `backend/data/seedMuseuContent.json` | O README identifica o conteúdo como export local; a origem intelectual do texto não está registada | **Fonte/termos por confirmar** |
| Imagens do museu, salas, pontos e produtos (14 ficheiros) | `backend/images/museum/`, `rooms/`, `points/`, `products/` | Os dados guardam caminhos locais, sem campo de fonte, autor ou licença | **Fonte/termos por confirmar** |
| Fotografias de perfil (2 ficheiros) | `backend/images/profiles/` | Não há registo de origem nem autorização | **Confirmar autorização antes de distribuir** |
| Vídeos (6 ficheiros) | `backend/videos/` | Os pontos referenciam os ficheiros; não há registo de autoria ou licença | **Fonte/termos por confirmar** |
| Imagem de marca | `frontend/public/Ultron Core.jpeg` | A origem não está identificada no projeto | **Fonte/termos por confirmar** |
| Mockups incluídos acima | `mockups/` | Já existiam na pasta de mockups junto à entrega; autoria e ferramenta não estão documentadas | **Autoria a preencher** |

Para cada recurso pendente, preencher **ficheiro**, **autor/fonte e ligação**,
**licença/autorização com evidência**, **alterações feitas** e **data de
obtenção**. Se não for possível confirmar a utilização, substituir o recurso
antes da entrega. A presença destes ficheiros no projeto não prova que sejam de
domínio público ou que tenham licença aberta.

## 4. Contribuições individuais

Não atribuí tarefas individuais porque essa informação não está registada no
projeto. Preencher antes da entrega:

| Elemento | Número | Contribuições concretas |
| --- | --- | --- |
| [preencher] | [preencher] | [preencher] |
| [preencher, se aplicável] | [preencher] | [preencher] |

## 5. Melhorias futuras

- Completar a atribuição das fontes e confirmar as condições de uso antes de
  distribuir o projeto.
- Acrescentar testes React Testing Library/Vitest para login, navegação e
  formulários quando as dependências puderem ser instaladas.
- Fazer uma demonstração manual em browser com MongoDB `museu-demo` e registar
  capturas/resultados dos fluxos principais.
- Dividir o bundle inicial e medir o carregamento após a otimização.
- Avaliar a troca do polling por Socket.IO autenticado, se houver necessidade
  de reduzir o atraso; nesse caso, usar salas separadas por equipa/gestão e por
  sessão de visita.

## 6. Conclusão

O código cobre os fluxos funcionais e técnicos principais do enunciado, e a
seed agora prepara uma demonstração repetível sem apagar sessões ou encomendas
e sem tocar em bases remotas. A revisão acrescentou testes de backend e do
detetor de notificações, melhorou a documentação Swagger e criou este relatório
com atribuições explícitas para as fontes ainda desconhecidas. A entrega final
continua dependente da confirmação das fontes, da execução visual com MongoDB
local e do backup quando aplicável.
