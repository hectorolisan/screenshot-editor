import { useSyncExternalStore } from 'react'
import { DEFAULTS, parseStyle, type Page, type Style } from './style'
import { read, write } from './storage'

export type LoadedImage = { bitmap: ImageBitmap; name: string; width: number; height: number }

export type State = {
  page: Page
  styles: Record<Page, Style>
  image: LoadedImage | null
  code: string
  // URL capture step: extension missing, capturing alone, or waiting for the click on its icon
  capture: { step: 'install' } | { step: 'capturing' | 'waiting'; host: string } | null
  notice: { text: string; bad?: boolean } | null
}

const SAMPLE = `type Size = { width: number; height: number }

// Largest canvas that fits the chosen resolution
export function fitRatio(box: Size, ratio: number): Size {
  const width = Math.min(box.width, box.height * ratio)

  return {
    width: Math.round(width),
    height: Math.round(width / ratio),
  }
}

const output = fitRatio({ width: 1920, height: 1080 }, 4 / 3)
console.log(output) // { width: 1440, height: 1080 }`

const key = (page: Page) => `style:${page}`

export const pageOf = (pathname: string): Page => (/\/code\/?$/.test(pathname) ? 'code' : 'image')

let state: State = {
  page: pageOf(location.pathname),
  styles: {
    image: parseStyle(read(key('image')), DEFAULTS.image),
    code: parseStyle(read(key('code')), DEFAULTS.code),
  },
  image: null,
  code: SAMPLE,
  capture: null,
  notice: null,
}

const listeners = new Set<() => void>()
const dirty = new Set<Page>()
let saving = 0

export const getState = () => state

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

function save() {
  clearTimeout(saving)
  for (const page of dirty) write(key(page), JSON.stringify(state.styles[page]))
  dirty.clear()
}

addEventListener('pagehide', save)

export function setStyle(patch: Partial<Style>) {
  const { page, styles } = state
  setState({ styles: { ...styles, [page]: { ...styles[page], ...patch } } })
  dirty.add(page)
  // dragging a slider fires dozens of changes per second
  clearTimeout(saving)
  saving = window.setTimeout(save, 300)
}

export const resetStyle = () => setStyle({ ...DEFAULTS[state.page], lang: state.styles[state.page].lang })

export const useStore = <T>(select: (s: State) => T) => useSyncExternalStore(subscribe, () => select(state))

export const useStyle = <K extends keyof Style>(name: K) => useStore((s) => s.styles[s.page][name])

let hiding = 0

export function notify(text: string, bad = false) {
  clearTimeout(hiding)
  setState({ notice: { text, bad } })
  hiding = window.setTimeout(() => setState({ notice: null }), bad ? 6000 : 2500)
}
