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

async function sendRequest(path, {
  token,
  method,
  bodyText,
  body,
  contentType,
  timeoutMs = 60000,
  signal,
}) {
  let response
  const timeoutController = new AbortController()
  const timeout = setTimeout(() => timeoutController.abort(), timeoutMs)
  const requestSignal = signal
    ? AbortSignal.any([signal, timeoutController.signal])
    : timeoutController.signal
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers: {
        ...(bodyText !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(body !== undefined
          ? { 'Content-Type': contentType || 'application/octet-stream' }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(bodyText !== undefined
        ? { body: bodyText }
        : body !== undefined
          ? { body }
          : {}),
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

async function uploadFile(path, { token, file, signal } = {}) {
  return sendRequest(path, {
    token,
    method: 'POST',
    body: file,
    contentType: file?.type || 'application/octet-stream',
    timeoutMs: 600000,
    signal,
  })
}

async function fetchFile(path, { token, signal } = {}) {
  let response
  try {
    const requestUrl = /^https?:\/\//i.test(path)
      ? path
      : path.startsWith('/api/')
        ? `${API_BASE_URL}${path}`
        : `${API_BASE_URL}/api${path}`
    response = await fetch(requestUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal,
    })
  } catch (error) {
    throw new Error('Não foi possível abrir o documento. Verifica a ligação e tenta novamente.', { cause: error })
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    const error = new Error(data.mensagem || `Não foi possível abrir o documento (${response.status}).`)
    error.status = response.status
    throw error
  }
  return response.blob()
}

export { api, uploadFile, fetchFile, withMutationFeedback }
