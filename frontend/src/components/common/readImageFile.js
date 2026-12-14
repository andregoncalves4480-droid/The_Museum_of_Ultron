const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

function readImageFile(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return Promise.reject(new Error('Escolhe uma imagem PNG, JPEG ou WebP.'))
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return Promise.reject(new Error('A imagem não pode ultrapassar 8 MB.'))
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Não foi possível ler o ficheiro. Tenta novamente.'))
    reader.readAsDataURL(file)
  })
}

export { readImageFile }
