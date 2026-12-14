function getValue(item, path) { return path.split('.').reduce((value, key) => value?.[key], item) }
function normalizeRows(data, key) {
  const rows = Array.isArray(data) ? data : data[key] || []
  return rows.map((row) => ({
    ...row,
    pontosInteresseNomes: Array.isArray(row.pontosInteresse)
      ? row.pontosInteresse.map((point) => point?.titulo || point?._id || point).join(' → ')
      : '',
    pontosInteresse: Array.isArray(row.pontosInteresse)
      ? row.pontosInteresse.map((point) => point?._id || point).join(',')
      : row.pontosInteresse,
  }))
}

export { getValue, normalizeRows }
