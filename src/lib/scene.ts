import { codeContent, FAMILY, type Token } from './code'
import { imageContent } from './image'
import { THEMES, type Lang, type ThemeId } from './languages'
import type { Content } from './render'
import { getState, notify } from './store'

let shown: { code: string; lang: Lang; theme: ThemeId; tokens: Token[][] } | null = null
let asked = ''
let repaint = () => {}

export const onRepaint = (callback: () => void) => void (repaint = callback)

// tokens arrive async; until then the last ones are reused line by line where the text still matches
function tokensFor(code: string, lang: Lang, theme: ThemeId): Token[][] | null {
  if (shown && shown.code === code && shown.lang === lang && shown.theme === theme) return shown.tokens
  const key = JSON.stringify([code, lang, theme])
  if (asked !== key) {
    asked = key
    import('./highlight')
      .then(({ highlight }) => highlight(code, lang, theme))
      .then((tokens) => {
        if (asked !== key) return
        shown = { code, lang, theme, tokens }
        repaint()
      })
      .catch(() => {
        if (asked !== key) return
        asked = ''
        notify('No se pudo cargar el resaltado. Revisa la conexión.', true)
      })
  }
  if (!shown || shown.theme !== theme) return null
  const old = new Map(shown.tokens.map((line) => [line.map((t) => t.text).join(''), line]))
  return code.split('\n').map((line) => old.get(line) ?? [{ text: line, color: THEMES[theme][2] }])
}

let last: { inputs: unknown[]; content: Content } | null = null

export function currentContent(): Content | null {
  const { page, styles, image, code } = getState()
  const { lang, theme, lineNumbers } = styles.code
  const inputs = page === 'image' ? [image] : [code, theme, lineNumbers, tokensFor(code, lang, theme)]
  if (page === 'image' && !image) return null
  if (last && last.inputs.length === inputs.length && last.inputs.every((v, i) => v === inputs[i])) return last.content
  const content =
    page === 'image' ? imageContent(image!) : codeContent(code, theme, lineNumbers, inputs[3] as Token[][] | null)
  last = { inputs, content }
  return content
}

// canvas text does not wait for web fonts
export const fontsReady = () =>
  Promise.all(['500 10px Poppins', '600 10px Poppins', `13px ${FAMILY}`].map((font) => document.fonts.load(font)))
