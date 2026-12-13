const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function api(path, { token, method = 'GET', body, signal } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Não foi possível contactar o servidor. Verifica a ligação e tenta novamente.', { cause: error })
  }
  const responseBody = await response.text()
  let data
  try {
    data = responseBody ? JSON.parse(responseBody) : {}
  } catch {
    throw new Error(response.ok
      ? 'O servidor devolveu uma resposta inválida.'
      : `O servidor não conseguiu concluir o pedido (${response.status}).`)
  }
  if (!response.ok) {
    const error = new Error(data.mensagem || `Erro ${response.status}`)
    error.status = response.status
    throw error
  }
  return data
}

export { api }
