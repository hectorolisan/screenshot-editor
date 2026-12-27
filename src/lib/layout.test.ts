import { describe, expect, it } from 'vitest'
import { layoutWindow, outputSize, ratioValue } from './layout'
import { RATIOS, RESOLUTIONS } from './style'

const style = { padding: 8, zoom: 100, radius: 64, bar: 'browser' } as const

describe('outputSize', () => {
  it('fits the ratio inside the resolution', () => {
    expect(outputSize('1920x1080', '4:3')).toEqual({ width: 1440, height: 1080 })
    expect(outputSize('1080x1920', '16:9')).toEqual({ width: 1080, height: 608 })
  })

  it('never exceeds the resolution nor deforms', () => {
    for (const resolution of RESOLUTIONS)
      for (const ratio of RATIOS) {
        const [w, h] = resolution.split('x').map(Number)
        const size = outputSize(resolution, ratio)
        expect(size.width).toBeLessThanOrEqual(w)
        expect(size.height).toBeLessThanOrEqual(h)
        expect(Math.abs(size.width / size.height - ratioValue(ratio))).toBeLessThan(0.003)
      }
  })
})

describe('layoutWindow', () => {
  const content = { width: 1600, height: 900 }

  it('keeps the content ratio, centred inside the padding', () => {
    const l = layoutWindow({ width: 1440, height: 1080 }, style, content)
    expect(l.width / l.height).toBeCloseTo(16 / 9)
    expect(l.x).toBeCloseTo(0.08 * 1080)
    expect(l.y * 2 + l.bar + l.height).toBeCloseTo(1080)
  })

  it('scales with the canvas, so the export matches the preview', () => {
    const small = layoutWindow({ width: 720, height: 540 }, style, content)
    const large = layoutWindow({ width: 1440, height: 1080 }, style, content)
    for (const key of ['x', 'y', 'width', 'height', 'bar', 'radius'] as const)
      expect(large[key]).toBeCloseTo(small[key] * 2)
  })

  it('limits the radius to half the window', () => {
    const l = layoutWindow({ width: 1440, height: 1080 }, { ...style, radius: 128 }, { width: 1000, height: 1 })
    expect(l.radius).toBeLessThanOrEqual((l.height + l.bar) / 2)
  })

  it('stops short content at its maximum scale', () => {
    const l = layoutWindow({ width: 1000, height: 1000 }, style, { width: 100, height: 50, maxScale: 2 })
    expect(l.width).toBe(200)
  })
})
