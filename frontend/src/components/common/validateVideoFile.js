const MAX_VIDEO_BYTES = 200 * 1024 * 1024
const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
]

function validateVideoFile(file) {
  if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
    throw new Error('Escolhe um vídeo MP4, WebM, OGG ou MOV.')
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error('O vídeo não pode ultrapassar 200 MB.')
  }
  return file
}

export { validateVideoFile }
