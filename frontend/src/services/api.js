const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const pendingMutations = new Map()
let mutationScopeId = 0

async function withMutationFeedback(message, operation) {
  const key = `scope-${++mutationScopeId}`
  window.dispatchEvent(new CustomEvent('museum:mutation-start', {
    detail: { key, message, scope: true },
  }))
  try {
    return await operation()
  } finally {
    window.dispatchEvent(new CustomEvent('museum:mutation-end', { detail: { key } }))
  }
}

async function sendRequest(path, { token, method, bodyText, signal }) {
  let response
  const timeoutController = new AbortController()
  const timeout = setTimeout(() => timeoutController.abort(), 20000)
  const requestSignal = signal
    ? AbortSignal.any([signal, timeoutController.signal])
    : timeoutController.signal
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers: {
        ...(bodyText !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(bodyText !== undefined ? { body: bodyText } : {}),
      signal: requestSignal,
    })
  } catch (error) {
    clearTimeout(timeout)
    if (error.name === 'AbortError') throw error
    throw new Error('Não foi possível contactar o servidor. Verifica a ligação e tenta novamente.', { cause: error })
  }
  clearTimeout(timeout)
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

async function api(path, { token, method = 'GET', body, signal } = {}) {
  const normalizedMethod = method.toUpperCase()
  const bodyText = body === undefined ? undefined : JSON.stringify(body)
  if (normalizedMethod === 'GET' || normalizedMethod === 'HEAD') {
    return sendRequest(path, { token, method: normalizedMethod, bodyText, signal })
  }

  // Coalesce identical writes while one is already in flight, preventing
  // double clicks from creating duplicate records or orders.
  const mutationKey = JSON.stringify([normalizedMethod, path, token || '', bodyText || ''])
  const currentRequest = pendingMutations.get(mutationKey)
  if (currentRequest) return currentRequest

  const request = sendRequest(path, { token, method: normalizedMethod, bodyText, signal })
  pendingMutations.set(mutationKey, request)
  window.dispatchEvent(new CustomEvent('museum:mutation-start', {
    detail: { key: mutationKey, method: normalizedMethod, path },
  }))

  try {
    return await request
  } finally {
    pendingMutations.delete(mutationKey)
    window.dispatchEvent(new CustomEvent('museum:mutation-end', { detail: { key: mutationKey } }))
  }
}

export { api, withMutationFeedback }
