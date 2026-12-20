function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function serializeQR(svg) {
  const clone = svg.cloneNode(true)
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink')
  return new XMLSerializer().serializeToString(clone)
}

async function downloadQR(format = 'png', filename = 'qr-code', elementId = 'generated-qr') {
  const svg = document.getElementById(elementId)
  if (!svg) throw new Error('O QR Code ainda não está disponível para descarregar.')

  const markup = serializeQR(svg)
  if (format === 'svg') {
    downloadBlob(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }), filename.replace(/\.[^.]+$/, '') + '.svg')
    return
  }
  if (format !== 'png') throw new Error('Formato de imagem não suportado.')

  const image = new Image()
  const sourceUrl = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('Não foi possível converter o QR Code em imagem.'))
      image.src = sourceUrl
    })

    const canvas = document.createElement('canvas')
    const scale = 4
    const size = Math.max(image.naturalWidth, image.naturalHeight, 180) * scale
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Este navegador não permite criar a imagem do QR Code.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size, size)
    context.imageSmoothingEnabled = false
    context.drawImage(image, 0, 0, size, size)

    const png = await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Não foi possível criar o PNG do QR Code.')), 'image/png')
    })
    downloadBlob(png, filename.replace(/\.[^.]+$/, '') + '.png')
  } finally {
    URL.revokeObjectURL(sourceUrl)
  }
}

export { downloadQR }
