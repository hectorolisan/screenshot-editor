import type { Content } from './render'
import { THEMES, type ThemeId } from './languages'

export type Token = { text: string; color: string }

export const MAX_CODE = 10_000

// design metrics at font size 13; everything scales from here
export const CODE = { font: 13, line: 22, char: 7.8, top: 21, left: 24, right: 24, minWidth: 420, minLines: 4 }

export const FAMILY = '"Geist Mono", ui-monospace, monospace'

export const cleanCode = (text: string) => text.replace(/\r\n?/g, '\n').replaceAll('\t', '  ').slice(0, MAX_CODE)

export function codeMetrics(code: string, lineNumbers: boolean) {
  const lines = code.split('\n')
  const longest = lines.reduce((max, line) => Math.max(max, line.length), 0)
  const gutter = lineNumbers ? String(lines.length).length * CODE.char + 18 : 0
  const textX = CODE.left + gutter
  return {
    lines,
    textX,
    width: Math.max(CODE.minWidth, textX + longest * CODE.char + CODE.right),
    height: Math.max(CODE.minLines, lines.length) * CODE.line + 2 * CODE.top,
  }
}

export function codeContent(code: string, themeId: ThemeId, lineNumbers: boolean, tokens: Token[][] | null): Content {
  const [, background, ink] = THEMES[themeId]
  const { lines, textX, width, height } = codeMetrics(code, lineNumbers)
  return {
    width,
    height,
    maxScale: 2,
    bar: { background, ink },
    draw(ctx, x, y, w, h) {
      const k = w / width
      ctx.fillStyle = background
      ctx.fillRect(x, y, w, h)
      ctx.font = `${CODE.font * k}px ${FAMILY}`
      ctx.textBaseline = 'alphabetic'
      // same baseline a browser uses for that line height, so the textarea caret lines up
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText('M')
      const base = y + CODE.top * k + (CODE.line * k - up - down) / 2 + up
      lines.forEach((line, i) => {
        const top = base + i * CODE.line * k
        if (lineNumbers) {
          ctx.globalAlpha = 0.4
          ctx.fillStyle = ink
          ctx.textAlign = 'right'
          ctx.fillText(String(i + 1), x + (textX - 18) * k, top)
          ctx.globalAlpha = 1
          ctx.textAlign = 'left'
        }
        let left = x + textX * k
        for (const token of tokens?.[i] ?? [{ text: line, color: ink }]) {
          ctx.fillStyle = token.color
          ctx.fillText(token.text, left, top)
          left += ctx.measureText(token.text).width
        }
      })
    },
  }
}
