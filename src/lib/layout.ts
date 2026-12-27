import type { Ratio, Resolution, Style } from './style'

export type Size = { width: number; height: number }
// maxScale (per unit) stops short code snippets from filling the canvas
export type ContentSize = Size & { maxScale?: number }

const pair = (text: string, sep: string) => text.split(sep).map(Number) as [number, number]

export const ratioValue = (ratio: Ratio) => {
  const [w, h] = pair(ratio, ':')
  return w / h
}

// largest box with that ratio inside the given one
export function fitRatio(box: Size, ratio: number): Size {
  const width = Math.min(box.width, box.height * ratio)
  return { width: Math.round(width), height: Math.round(width / ratio) }
}

export function outputSize(resolution: Resolution, ratio: Ratio): Size {
  const [width, height] = pair(resolution, 'x')
  return fitRatio({ width, height }, ratioValue(ratio))
}

// every length scales with this, so preview and export match at any size
export const unitOf = (width: number, height: number) => Math.sqrt(width * height) / 1000

export type Layout = { unit: number; x: number; y: number; width: number; bar: number; height: number; radius: number }

export function layoutWindow(
  canvas: Size,
  { padding, zoom, radius, bar }: Pick<Style, 'padding' | 'zoom' | 'radius' | 'bar'>,
  content: ContentSize,
): Layout {
  const unit = unitOf(canvas.width, canvas.height)
  const pad = (padding / 100) * Math.min(canvas.width, canvas.height)
  const barHeight = bar === 'none' ? 0 : 44 * unit
  const scale = Math.min(
    (canvas.width - 2 * pad) / content.width,
    (canvas.height - 2 * pad - barHeight) / content.height,
    (content.maxScale ?? Infinity) * unit,
  )
  const z = zoom / 100
  const width = content.width * scale * z
  const height = content.height * scale * z
  const barZoomed = barHeight * z
  return {
    unit,
    width,
    height,
    bar: barZoomed,
    x: (canvas.width - width) / 2,
    y: (canvas.height - height - barZoomed) / 2,
    // slider px refer to a 4K-wide canvas, the size of the approved design reference
    radius: Math.min(radius * 0.32 * unit, width / 2, (height + barZoomed) / 2),
  }
}
