import { describe, expect, it } from 'vitest'
import { parseHex, toCss, toHex } from './color'
import { DEFAULTS, parseStyle } from './style'

const d = DEFAULTS.image

describe('parseStyle', () => {
  it('keeps a saved style', () => {
    const saved = { ...d, ratio: '1:1', pattern: 'hexagons', patternCount: 12, solid: { r: 1, g: 2, b: 3, a: 0.5 } }
    expect(parseStyle(JSON.stringify(saved), d)).toEqual(saved)
  })

  it.each([null, '', '{', '3', 'null', '[]'])('falls back to the defaults with %s', (json) => {
    expect(parseStyle(json, d)).toEqual(d)
  })

  it('replaces only the bad fields', () => {
    const json = JSON.stringify({
      ratio: '7:7',
      padding: 999,
      zoom: '100',
      patternCount: 0,
      lang: 'toString',
      solid: { r: 300, g: 10 },
      barText: 'x'.repeat(500),
      shadow: 'low',
    })
    const s = parseStyle(json, d)
    expect(s).toMatchObject({ ratio: d.ratio, padding: d.padding, zoom: d.zoom, patternCount: d.patternCount })
    expect(s).toMatchObject({ lang: d.lang, shadow: 'low', solid: { r: d.solid.r, g: 10 } })
    expect(s.barText).toHaveLength(80)
  })

  it('fills fields added after the style was saved', () => {
    const { patternCount, ...old } = d
    expect(parseStyle(JSON.stringify(old), d).patternCount).toBe(patternCount)
  })
})

describe('color', () => {
  it('parses short and long hex, with or without #', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 })
    expect(parseHex(' cde4ce ')).toEqual({ r: 205, g: 228, b: 206, a: 1 })
    expect(parseHex('#ffff')).toBeNull()
    expect(parseHex('red')).toBeNull()
  })

  it('prints hex and css', () => {
    expect(toHex({ r: 0, g: 15.6, b: 255, a: 0.2 })).toBe('#0010FF')
    expect(toCss({ r: 1, g: 2, b: 3, a: 0.5 })).toBe('rgb(1 2 3 / 0.5)')
  })
})
