import { loadImage } from './image'
import { goTo } from './route'
import { notify, setState } from './store'

export const INSTALL_URL = 'https://github.com/hectorolisan/screenshot-editor#browser-extension'

const WEB = 'screenshot-editor-web'
const EXTENSION = 'screenshot-editor-extension'

export function parseUrl(text: string): URL | null {
  const value = text.trim()
  if (!value) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[^/]+:\d/.test(value) ? value : `https://${value}`)
    const web = url.protocol === 'https:' || url.protocol === 'http:'
    return web && !url.username && !url.password && /\.|^localhost$/.test(url.hostname) ? url : null
  } catch {
    return null
  }
}

type Capture = { image: string; name: string }

// any script in the page can post messages: check origin and shape
export function parseCapture(event: Pick<MessageEvent, 'origin' | 'source' | 'data'>): Capture | null {
  const { data, origin, source } = event
  if (source !== window || origin !== location.origin || !data || typeof data !== 'object') return null
  const { from, type, image, name } = data as Record<string, unknown>
  if (from !== EXTENSION || type !== 'capture' || typeof image !== 'string') return null
  if (!image.startsWith('data:image/png;base64,')) return null
  return { image, name: typeof name === 'string' && name ? name.slice(0, 100) : 'captura' }
}

const post = (message: object) => window.postMessage({ from: WEB, ...message }, location.origin)

const installed = () => document.documentElement.dataset.screenshotEditor !== undefined

export function captureUrl(text: string) {
  const url = parseUrl(text)
  if (!url) return notify('Escribe una dirección web válida, como https://tu-web.com', true)
  if (!installed()) return setState({ capture: { step: 'install' } })
  post({ type: 'open', url: url.href })
  setState({ capture: { step: 'waiting', host: url.hostname } })
}

export const focusTab = () => post({ type: 'focus' })

export function listenExtension() {
  addEventListener('message', async (event) => {
    const capture = parseCapture(event)
    if (!capture) return
    goTo('image')
    const blob = await (await fetch(capture.image)).blob()
    await loadImage(blob, `${capture.name}.png`)
  })
  // the extension holds the capture until the page can receive it
  post({ type: 'ready' })
}
