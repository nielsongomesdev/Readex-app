const OUTPUT_TYPE = 'image/jpeg'
const OUTPUT_QUALITY = 0.86

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Imagem inválida.'))
    }
    image.src = url
  })
}

export async function resizeImageFile(file: File, size: number): Promise<string> {
  const image = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas indisponível.')

  const side = Math.min(image.naturalWidth, image.naturalHeight)
  const offsetX = (image.naturalWidth - side) / 2
  const offsetY = (image.naturalHeight - side) / 2
  context.drawImage(image, offsetX, offsetY, side, side, 0, 0, size, size)
  return canvas.toDataURL(OUTPUT_TYPE, OUTPUT_QUALITY)
}
