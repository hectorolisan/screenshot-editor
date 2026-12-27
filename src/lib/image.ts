import { IMAGE_BAR, type Content } from './render'
import { notify, setState, type LoadedImage } from './store'

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_BYTES = 50 * 1024 * 1024
// largest export side (1920) at the maximum zoom (150 %)
const MAX_SIDE = 2880

export const checkImage = ({ type, size }: { type: string; size: number }) => {
  if (!IMAGE_TYPES.includes(type)) return 'Formato no compatible. Usa PNG, JPG o WEBP.'
  if (size > MAX_BYTES) return 'La imagen supera los 50 MB.'
  return null
}

let latest = 0

export async function loadImage(file: Blob, name: string) {
  const problem = checkImage(file)
  if (problem) return notify(problem, true)
  const turn = ++latest
  try {
    let bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    const scale = MAX_SIDE / Math.max(width, height)
    if (scale < 1) {
      const small = await createImageBitmap(bitmap, {
        resizeWidth: Math.max(1, Math.round(width * scale)),
        resizeHeight: Math.max(1, Math.round(height * scale)),
        resizeQuality: 'high',
      })
      bitmap.close()
      bitmap = small
    }
    // a newer image was chosen while this one decoded
    if (turn !== latest) return bitmap.close()
    setState({ image: { bitmap, name, width, height }, capture: null })
  } catch {
    notify('No se pudo leer la imagen. Puede estar dañada.', true)
  }
}

export const imageFrom = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].find((file) => file.type.startsWith('image/')) ?? data?.files[0]

export const imageContent = ({ bitmap }: LoadedImage): Content => ({
  width: bitmap.width,
  height: bitmap.height,
  bar: IMAGE_BAR,
  draw(ctx, x, y, width, height) {
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, x, y, width, height)
  },
})
