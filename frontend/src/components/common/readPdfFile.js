const MAX_PDF_BYTES = 7 * 1024 * 1024

function readPdfFile(file) {
  if (!file || (file.type && file.type !== 'application/pdf') || !/\.pdf$/i.test(file.name)) {
    return Promise.reject(new Error('Escolhe um documento PDF.'))
  }
  if (file.size > MAX_PDF_BYTES) {
    return Promise.reject(new Error('Cada PDF pode ter no máximo 7 MB.'))
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, dataUrl: reader.result })
    reader.onerror = () => reject(new Error('Não foi possível ler o PDF. Tenta novamente.'))
    reader.readAsDataURL(file)
  })
}

export { readPdfFile, MAX_PDF_BYTES }
