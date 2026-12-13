const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function api(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE_URL}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const responseBody = await response.text()
  let data
  try {
    data = responseBody ? JSON.parse(responseBody) : {}
  } catch {
    throw new Error('A API devolveu uma resposta inválida.')
  }
  if (!response.ok) throw new Error(data.mensagem || `Erro ${response.status}`)
  return data
}

export { api }
