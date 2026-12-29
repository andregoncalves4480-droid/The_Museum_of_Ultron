# Museu — backend

API Node.js, Express e MongoDB organizada por modelos, controladores e rotas.

## Executar localmente

1. Instale e inicie o MongoDB local, ou configure `MONGODB_URI` para a base que o backend deve usar.
2. Crie `backend/.env` com `JWT_SECRET` (segredo aleatório), `JWT_EXPIRES_IN`
   (por exemplo `1d`) e, opcionalmente, `PORT` e `MONGODB_URI`.
3. Na pasta `backend`, execute `npm install` e `npm start`.
4. Para preparar uma base local dedicada, execute:
   `DEMO_MONGODB_URI='mongodb://127.0.0.1:27017/museu-demo' node data/seedDemo.js --confirmar-base-local-demo`.
   A seed recusa bases remotas e qualquer nome de base diferente de `museu-demo`.
   Para abrir a demonstração, configure `MONGODB_URI` do backend para essa mesma base.

A seed usa `data/seedMuseuContent.json` para os conteúdos ilustrativos e mantém
os IDs e caminhos relativos dos media. As contas e a atividade são dados
sintéticos criados pela própria seed. A execução é repetível, não elimina
sessões, encomendas nem respostas existentes e só altera a base local dedicada
`museu-demo`. As sessões históricas sintéticas ficam inativas e servem para os
indicadores; o visitante da demonstração inicia uma visita nova. Não há uma
opção de reset.

O frontend usa o endpoint `http://localhost:3000` através do proxy do Vite.
As imagens carregadas ficam sob `backend/images/`, os vídeos sob `backend/videos/`
e os documentos PDF dos pontos sob `backend/documents/`.

## API e testes

- Swagger UI interativo: `http://localhost:3000/api-docs`
- Documento Swagger 2.0: `http://localhost:3000/api-docs/openapi.json`
- Testes automatizados: `npm test`

## Backup da base de dados

O repositório não inclui um dump. Para uma instalação MongoDB local que
pretendas entregar, confirma primeiro que a base é a tua cópia de demonstração
e que o destino tem espaço suficiente. Depois, a partir da pasta `backend`:

```sh
mkdir -p backups
mongodump --uri='mongodb://127.0.0.1:27017/museu-demo' --out='./backups/museu-demo'
```

Para restaurar uma cópia local de demonstração, confirma o destino e usa:

```sh
mongorestore --uri='mongodb://127.0.0.1:27017/museu-demo' --drop './backups/museu-demo/museu-demo'
```

`--drop` substitui collections da base indicada; usa-o apenas numa base local
descartável cuja substituição foi confirmada. Em MongoDB Atlas, não entregues
um dump local como substituto da configuração e acesso documentados.
