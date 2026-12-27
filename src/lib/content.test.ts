import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanCode, codeMetrics, MAX_CODE } from './code'
import { fileName } from './export'
import { captureUrl, parseCapture, parseUrl } from './extension'
import { checkImage, loadImage } from './image'
import { goTo } from './route'
import { getState, pageOf, resetStyle, setState, setStyle } from './store'
import { DEFAULTS } from './style'

describe('code', () => {
  it('normalises line ends, tabs and length', () => {
    expect(cleanCode('a\r\n\tb\rc')).toBe('a\n  b\nc')
    expect(cleanCode('x'.repeat(MAX_CODE + 5))).toHaveLength(MAX_CODE)
  })

  it('grows with the longest line and the gutter', () => {
    const long = 'x'.repeat(200)
    const plain = codeMetrics(long, false)
    expect(plain.width).toBeGreaterThan(1500)
    expect(codeMetrics(long, true).textX).toBeGreaterThan(plain.textX)
    expect(codeMetrics('', false).height).toBe(codeMetrics('a\nb', false).height)
  })
})

describe('files', () => {
  it('builds safe names', () => {
    expect(fileName('Mi captura (1).jpeg', 'webp')).toBe('Mi-captura-1-.webp')
    expect(fileName('../../etc/passwd', 'png')).not.toContain('/')
    expect(fileName('', 'png')).toBe('captura.png')
  })

  it('rejects unsupported or huge images', () => {
    expect(checkImage({ type: 'image/png', size: 1 })).toBeNull()
    expect(checkImage({ type: 'image/svg+xml', size: 1 })).toMatch('Formato')
    expect(checkImage({ type: 'image/webp', size: 51 * 1024 ** 2 })).toMatch('50 MB')
  })

  it('keeps the newest image when two decode at once', async () => {
    const done: ((bitmap: object) => void)[] = []
    vi.stubGlobal('createImageBitmap', () => new Promise((resolve) => done.push(resolve)))
    const png = new Blob(['x'], { type: 'image/png' })
    const bitmap = () => ({ width: 10, height: 10, close: vi.fn() })
    const old = bitmap()
    const loads = [loadImage(png, 'old.png'), loadImage(png, 'new.png')]
    done[1](bitmap())
    done[0](old)
    await Promise.all(loads)
    expect(getState().image?.name).toBe('new.png')
    expect(old.close).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('extension', () => {
  it.each([
    ['tu-web.com/a?b=1', 'https://tu-web.com/a?b=1'],
    [' http://localhost:3000 ', 'http://localhost:3000/'],
    ['localhost:3000', 'https://localhost:3000/'],
  ])('accepts %s', (text, href) => expect(parseUrl(text)?.href).toBe(href))

  it.each(['', 'hola', 'javascript:alert(1)', 'file:///c:/x', 'data:text/html,x', 'https://user:pass@web.com'])(
    'rejects %s',
    (text) => expect(parseUrl(text)).toBeNull(),
  )

  it('accepts captures only from this page', () => {
    const data = {
      from: 'screenshot-editor-extension',
      type: 'capture',
      image: 'data:image/png;base64,AA',
      name: 'a.b',
    }
    const event = { source: window, origin: location.origin, data }
    expect(parseCapture(event)).toEqual({ image: data.image, name: 'a.b' })
    expect(parseCapture({ ...event, origin: 'https://evil.com' })).toBeNull()
    expect(parseCapture({ ...event, source: null })).toBeNull()
    expect(parseCapture({ ...event, data: { ...data, image: 'https://evil.com/x.png' } })).toBeNull()
    expect(parseCapture({ ...event, data: null })).toBeNull()
  })

  it('asks for the extension when it is missing', () => {
    captureUrl('tu-web.com')
    expect(getState().capture).toEqual({ step: 'install' })
    document.documentElement.dataset.screenshotEditor = '1.0.0'
    captureUrl('tu-web.com')
    expect(getState().capture).toEqual({ step: 'waiting', host: 'tu-web.com' })
    document.documentElement.dataset.screenshotEditor = '1.1.0'
    captureUrl('tu-web.com')
    expect(getState().capture).toEqual({ step: 'capturing', host: 'tu-web.com' })
  })
})

describe('store', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('reads the page from the path', () => {
    expect(pageOf('/screenshot-editor/code/')).toBe('code')
    expect(pageOf('/code')).toBe('code')
    expect(pageOf('/screenshot-editor/')).toBe('image')
  })

  it('saves each page style once per burst, and resets it', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem')
    setStyle({ zoom: 80 })
    setStyle({ zoom: 90 })
    expect(write).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(write).toHaveBeenCalledTimes(1)
    expect(JSON.parse(localStorage.getItem('style:image')!).zoom).toBe(90)
    expect(getState().styles.code.zoom).toBe(100)
    resetStyle()
    expect(getState().styles.image).toEqual(DEFAULTS.image)
  })

  it('switches page without losing the code', () => {
    setState({ code: 'mine' })
    goTo('code')
    expect(location.pathname).toBe('/code/')
    expect(getState()).toMatchObject({ page: 'code', code: 'mine', capture: null })
  })
})
