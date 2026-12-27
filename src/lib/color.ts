export type Rgba = { r: number; g: number; b: number; a: number }

const byte = (n: number) => Math.min(255, Math.max(0, Math.round(n)))

export function parseHex(text: string): Rgba | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim())
  if (!m) return null
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]
  const n = parseInt(h, 16)
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: 1 }
}

export const hex = (value: string): Rgba => parseHex(value) ?? { r: 0, g: 0, b: 0, a: 1 }

export const toHex = ({ r, g, b }: Rgba) =>
  '#' + [r, g, b].map((n) => byte(n).toString(16).padStart(2, '0').toUpperCase()).join('')

export const toCss = ({ r, g, b, a }: Rgba) => `rgb(${byte(r)} ${byte(g)} ${byte(b)} / ${a})`

export const sameColor = (x: Rgba, y: Rgba) => x.r === y.r && x.g === y.g && x.b === y.b && x.a === y.a

// WCAG relative luminance, over white when translucent
export function luminance({ r, g, b, a }: Rgba) {
  const [x, y, z] = [r, g, b].map((n) => {
    const c = (n * a) / 255 + 1 - a
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * x + 0.7152 * y + 0.0722 * z
}
