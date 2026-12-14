const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const DEFAULT_IMAGE = '/Ultron%20Core.jpeg'

function imageUrl(value) {
  if (!value || typeof value !== 'string') return DEFAULT_IMAGE
  if (/^(https?:|data:|blob:)/i.test(value)) return value
  if (value.startsWith('/api/media/')) return `${API_BASE_URL}${value}`
  const cleanPath = value.replace(/^\/+/, '')
  const imagePath = `/${cleanPath.startsWith('images/') ? cleanPath : `images/${cleanPath}`}`
  return `${API_BASE_URL}${imagePath}`
}

function fallbackImageOnError(event) {
  const fallback = new URL(DEFAULT_IMAGE, window.location.origin).href
  if (event.currentTarget.src !== fallback) event.currentTarget.src = DEFAULT_IMAGE
}

function validHttpUrl(value) {
  if (!value || typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

export { DEFAULT_IMAGE, imageUrl, fallbackImageOnError, validHttpUrl }
