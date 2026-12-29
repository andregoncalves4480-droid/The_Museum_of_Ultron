const navigation = [
  ['dashboard', 'Visão geral', '◉'],
  ['museum', 'Museu', '⌂'],
  ['accounts', 'Contas e aprovação', '♙'],
  ['layouts', 'Configurar layouts', '▧'],
  ['rooms', 'Salas', '▤'],
  ['points', 'Pontos de interesse', '⌖'],
  ['routes', 'Percursos', '↗'],
  ['challenges', 'Desafios', '◇'],
  ['products', 'Produtos', '▧'],
  ['orders', 'Encomendas', '▣'],
  ['satisfaction', 'Satisfação', '☆'],
  ['messages', 'Chat de apoio', '◌'],
]

const navigationGroups = [
  { label: 'Início', items: ['dashboard'] },
  { label: 'Museu', items: ['museum'] },
  { label: 'Conteúdos', items: ['rooms', 'points', 'routes', 'challenges', 'layouts', 'products'] },
  { label: 'Operações', items: ['orders', 'satisfaction', 'messages'] },
  { label: 'Administração', items: ['accounts'] },
]

const resources = {
  rooms: {
    title: 'Salas', heading: 'Cada sala guarda uma história.', description: 'Organize os espaços e a informação que acompanha cada visita.', action: 'Criar sala', endpoint: '/rooms', key: 'salas', create: true,
    columns: [['imagem', 'Imagem'], ['nome', 'Nome'], ['piso', 'Piso'], ['estadoPublicacao', 'Estado']],
    fields: [['nome', 'Nome'], ['descricao', 'Descrição', 'textarea'], ['piso', 'Piso'], ['base64image', 'Imagem da sala', 'file']],
    payload: (form) => ({ ...form, piso: Number(form.piso) || 0 }),
  },
  points: {
    title: 'Pontos de interesse', heading: 'O conhecimento, ponto a ponto.', description: 'Pesquise, organize e publique os conteúdos do guia.', action: 'Criar ponto', endpoint: '/points-of-interest', key: 'pontos', create: true,
    columns: [['imagem', 'Imagem'], ['titulo', 'Título'], ['sala.nome', 'Sala'], ['categoria', 'Categoria'], ['video', 'Vídeo'], ['estadoPublicacao', 'Estado']],
    fields: [['titulo', 'Título'], ['descricao', 'Descrição', 'textarea'], ['categoria', 'Categoria'], ['sala', 'Sala', 'room'], ['video', 'Vídeo', 'video'], ['documentos', 'Ligações para documentos PDF (separadas por vírgula)'], ['documentosParaUpload', 'Anexar documentos PDF', 'pdf'], ['base64image', 'Imagem (JPEG ou PNG)', 'file']],
    payload: (form) => ({ ...form, documentos: Array.isArray(form.documentos) ? form.documentos : (form.documentos || '').split(',').map((url) => url.trim()).filter(Boolean) }),
  },
  layouts: {
    title: 'Configurar layouts', heading: 'Uma visita com a sua própria forma.', description: 'Escolha como os pontos aparecem no guia, sem escrever listas de secções.', action: 'Criar layout', endpoint: '/layouts', key: 'layouts', create: true,
    columns: [['pontoInteresse.titulo', 'Ponto'], ['modelo', 'Modelo'], ['estadoPublicacao', 'Estado']],
    fields: [['pontoInteresse', 'Ponto de interesse', 'point']],
    payload: (form) => ({
      ...form,
      ordemSecoes: Array.isArray(form.ordemSecoes)
        ? form.ordemSecoes
        : (form.ordemSecoes || 'descricao,galeria,video,documentos').split(',').map((item) => item.trim()).filter(Boolean),
      secoesAtivas: Array.isArray(form.secoesAtivas)
        ? form.secoesAtivas
        : (form.secoesAtivas || '').split(',').map((item) => item.trim()).filter(Boolean),
    }),
  },
  routes: {
    title: 'Percursos', heading: 'Caminhos para descobrir o museu.', description: 'Crie percursos com uma sequência de pontos e duração estimada.', action: 'Criar percurso', endpoint: '/percursos', key: 'percursos', create: true,
    columns: [['nome', 'Nome'], ['duracaoEstimada', 'Duração'], ['pontosInteresseNomes', 'Sequência de pontos'], ['estadoPublicacao', 'Estado']],
    fields: [['nome', 'Nome'], ['descricao', 'Descrição', 'textarea'], ['duracaoEstimada', 'Duração (minutos)'], ['pontosInteresse', 'Sequência de pontos', 'points']],
    payload: (form) => ({ ...form, duracaoEstimada: Number(form.duracaoEstimada) || 0, pontosInteresse: Array.isArray(form.pontosInteresse) ? form.pontosInteresse : (form.pontosInteresse || '').split(',').map((id) => id.trim()).filter(Boolean) }),
  },
  challenges: {
    title: 'Desafios', heading: 'Aprender também pode ser um jogo.', description: 'Associe perguntas aos pontos de interesse e acompanhe a pontuação.', action: 'Criar desafio', endpoint: '/challenges', key: 'desafios', create: true,
    columns: [['pergunta', 'Pergunta'], ['ponto', 'Ponto'], ['pontuacao', 'Pontos'], ['estadoPublicacao', 'Estado']],
    fields: [['pergunta', 'Pergunta'], ['pontoInteresse', 'Ponto de interesse', 'point'], ['opcoes', 'Opções (separadas por vírgula)'], ['respostaCorreta', 'Índice da resposta correta (a começar em 0)'], ['pontos', 'Pontuação']],
    payload: (form) => ({ ...form, opcoes: Array.isArray(form.opcoes) ? form.opcoes : (form.opcoes || '').split(',').map((item) => item.trim()).filter(Boolean), respostaCorreta: Number(form.respostaCorreta), pontos: Number(form.pontos) || 0 }),
  },
  products: {
    title: 'Produtos', heading: 'Objetos para levar consigo.', description: 'Gira o catálogo, os preços, o stock e a publicação.', action: 'Criar produto', endpoint: '/products', key: 'produtos', create: true,
    columns: [['imagem', 'Imagem'], ['nome', 'Nome'], ['categoria', 'Categoria'], ['preco', 'Preço'], ['stock', 'Stock'], ['estadoPublicacao', 'Estado']],
    fields: [['nome', 'Nome'], ['descricao', 'Descrição', 'textarea'], ['categoria', 'Categoria'], ['preco', 'Preço (€)'], ['stock', 'Stock'], ['base64image', 'Imagem (JPEG ou PNG)', 'file']],
    payload: (form) => ({ ...form, preco: Number(form.preco) || 0, stock: Number(form.stock) || 0 }),
  },
  orders: {
    title: 'Encomendas', heading: 'Da loja do museu até ao levantamento.', description: 'Consulte pedidos e atualize o estado de preparação.', endpoint: '/orders', key: 'encomendas',
    columns: [['cliente.nome', 'Cliente'], ['total', 'Total'], ['estado', 'Estado'], ['createdAt', 'Data']],
  },
  satisfaction: {
    title: 'Respostas de satisfação', endpoint: '/satisfaction', key: 'avaliacoes',
    columns: [['avaliacaoGeral', 'Classificação'], ['clarezaInformacao', 'Clareza'], ['comentario', 'Comentário'], ['createdAt', 'Data']],
  },
}

export { navigation, navigationGroups, resources }
