import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import '@fontsource-variable/bricolage-grotesque/wght.css'
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '../../src/index.css'
import App from '../../src/App'
import { setState, type LoadedImage, type State } from '../../src/lib/store'
import type { Token } from '../../src/lib/code'
import type { ThemeId } from '../../src/lib/languages'

declare const __TOKENS__: Record<string, Record<ThemeId, Token[][]>>

export { codeContent, codeMetrics, CODE } from '../../src/lib/code'
export { hex, toCss } from '../../src/lib/color'
export { LANGS, THEMES } from '../../src/lib/languages'
export { layoutWindow } from '../../src/lib/layout'
export { IMAGE_BAR, render } from '../../src/lib/render'
export { DEFAULTS, GRADIENTS, PATTERNS, SWATCHES } from '../../src/lib/style'
export { SNIPPETS } from './snippets'
export const TOKENS = __TOKENS__

export const mount = (node: HTMLElement) => flushSync(() => createRoot(node).render(createElement(App)))

/** Puts the editor in a state and draws it before returning. */
export const show = (state: Partial<State>) => flushSync(() => setState(state))

export const imageOf = (img: HTMLImageElement, name: string) =>
  ({ bitmap: img, name, width: img.naturalWidth, height: img.naturalHeight }) as unknown as LoadedImage
