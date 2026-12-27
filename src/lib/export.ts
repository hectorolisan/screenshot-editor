import { outputSize } from './layout'
import { LANGS } from './languages'
import { render } from './render'
import { currentContent, fontsReady } from './scene'
import { getState, notify } from './store'
import type { Format } from './style'

const MIME: Record<Format, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }

export const fileName = (name: string, format: Format) =>
  `${name.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '-') || 'captura'}.${format}`

export const codeName = () => `codigo.${LANGS[getState().styles.code.lang][2]}`

async function exportBlob(format: Format) {
  const { page, styles } = getState()
  const style = styles[page]
  await fontsReady()
  const size = outputSize(style.resolution, style.ratio)
  const canvas = new OffscreenCanvas(size.width, size.height)
  const ctx = canvas.getContext('2d')!
  render(ctx, size, style, currentContent())
  if (format === 'jpg') {
    // no alpha in JPG: white shows behind translucent backgrounds
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, size.width, size.height)
  }
  const type = MIME[format]
  const blob = await canvas.convertToBlob({ type, quality: 0.95 })
  // browsers without that encoder silently return PNG
  if (blob.type !== type) throw new Error(`Unsupported encoder: ${type}`)
  return blob
}

export async function download() {
  const { page, styles, image } = getState()
  const { format } = styles[page]
  try {
    const url = URL.createObjectURL(await exportBlob(format))
    const link = document.createElement('a')
    link.href = url
    link.download = fileName(page === 'image' ? (image?.name ?? '') : codeName(), format)
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    notify('Imagen descargada')
  } catch {
    notify(`Este navegador no pudo exportar en ${format.toUpperCase()}. Prueba con PNG.`, true)
  }
}

export async function copy() {
  try {
    // the promise goes inside the item: Safari needs write() in the same user gesture
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportBlob('png') })])
    notify('Imagen copiada')
  } catch {
    notify('El navegador no permitió copiar. Descarga la imagen.', true)
  }
}
