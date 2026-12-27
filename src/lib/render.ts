import { luminance, toCss, type Rgba } from './color'
import { layoutWindow, unitOf, type ContentSize, type Layout, type Size } from './layout'
import type { Pattern, Shadow, Style } from './style'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export type Content = ContentSize & {
  bar: { background: string; ink: string }
  draw: (ctx: Ctx, x: number, y: number, width: number, height: number) => void
}

export const IMAGE_BAR = { background: '#141414', ink: '#FFFFFF' }

function fillBackground(ctx: Ctx, { width, height }: Size, s: Style) {
  if (s.fill === 'solid') {
    ctx.fillStyle = toCss(s.solid)
  } else {
    const cx = width / 2
    const cy = height / 2
    let gradient: CanvasGradient
    if (s.gradient === 'radial') {
      gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(cx, cy))
    } else {
      // same geometry as CSS linear-gradient(angle)
      const a = (s.angle * Math.PI) / 180
      const half = (Math.abs(width * Math.sin(a)) + Math.abs(height * Math.cos(a))) / 2
      const dx = Math.sin(a) * half
      const dy = -Math.cos(a) * half
      gradient = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
    }
    gradient.addColorStop(0, toCss(s.from))
    gradient.addColorStop(1, toCss(s.to))
    ctx.fillStyle = gradient
  }
  ctx.fillRect(0, 0, width, height)
}

const mix = (a: Rgba, b: Rgba): Rgba => ({
  r: (a.r + b.r) / 2,
  g: (a.g + b.g) / 2,
  b: (a.b + b.b) / 2,
  a: (a.a + b.a) / 2,
})

// two cells per count unit on the longest side: 60 x 2 x 4/3
const NOISE_SIDE = 160

let noiseTile: OffscreenCanvas | undefined

// one pixel per cell, scaled up without smoothing: sharp squares, one draw call
function noise(ink: number, density: number) {
  noiseTile ??= new OffscreenCanvas(NOISE_SIDE, NOISE_SIDE)
  const ctx = noiseTile.getContext('2d')!
  const cells = ctx.createImageData(NOISE_SIDE, NOISE_SIDE)
  // fixed seed: the export gets the same cells as the preview, and sliders do not shuffle them
  let seed = 1
  for (let i = 0; i < cells.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647
    cells.data.fill(ink, i, i + 3)
    cells.data[i + 3] = seed / 2147483647 < density ? 255 : 0
  }
  ctx.putImageData(cells, 0, 0)
  return noiseTile
}

type Tracer = (path: Path2D, w: number, h: number, step: number, t: number, count: number) => number | void

// stroke width as a share of the step; squared so thin values stay easy to pick
const thin = (step: number, t: number) => step * (0.02 + 0.33 * t * t)

function eachCell(w: number, h: number, step: number, draw: (x: number, y: number) => void) {
  for (let y = step / 2, row = 0; y < h + step; y += step, row++)
    for (let x = row % 2 ? step : step / 2; x < w + step; x += step) draw(x, y)
}

// count is the number of shapes across the canvas and sets the step between them;
// each tracer returns the stroke width, or nothing when the path must be filled
const TRACERS: Record<Exclude<Pattern, 'none' | 'noise'>, Tracer> = {
  dots(path, w, h, step, t) {
    const r = step * (0.03 + 0.3 * t * t)
    eachCell(w, h, step, (x, y) => {
      path.moveTo(x + r, y)
      path.arc(x, y, r, 0, 2 * Math.PI)
    })
  },
  grid(path, w, h, step, t) {
    for (let x = step / 2; x < w; x += step) {
      path.moveTo(x, 0)
      path.lineTo(x, h)
    }
    for (let y = step / 2; y < h; y += step) {
      path.moveTo(0, y)
      path.lineTo(w, y)
    }
    return thin(step, t)
  },
  stripes(path, w, h, _step, t, count) {
    const step = w / count
    for (let i = 0; i < count; i++) path.rect(i * step, 0, step * (0.1 + 0.65 * t), h)
  },
  diagonals(path, w, h, step, t) {
    const gap = step * Math.SQRT2
    for (let x = -h; x < w + gap; x += gap) {
      path.moveTo(x - gap, h + gap)
      path.lineTo(x + h + gap, -gap)
    }
    return step * (0.05 + 0.6 * t)
  },
  waves(path, w, h, step, t) {
    const half = step * 1.4
    for (let y = 0; y < h + step; y += step) {
      path.moveTo(0, y)
      for (let x = 0, up = 1; x < w; x += half, up = -up)
        path.quadraticCurveTo(x + half / 2, y + up * step * 0.45, x + half, y)
    }
    return thin(step, t)
  },
  zigzag(path, w, h, step, t) {
    for (let y = 0; y < h + step; y += step) {
      path.moveTo(0, y)
      for (let x = 0, up = 1; x < w; x += step * 0.7, up = -up)
        path.lineTo(x + step * 0.7, y + (up > 0 ? step * 0.5 : 0))
    }
    return thin(step, t)
  },
  circles(path, w, h, _step, t, count) {
    const step = Math.hypot(w, h) / 2 / count
    for (let i = 1; i <= count; i++) {
      path.moveTo(w / 2 + i * step, h / 2)
      path.arc(w / 2, h / 2, i * step, 0, 2 * Math.PI)
    }
    return step * (0.05 + 0.6 * t)
  },
  rays(path, w, h, _step, t, count) {
    const reach = Math.hypot(w, h)
    const slice = (2 * Math.PI) / count
    const open = slice * (0.1 + 0.65 * t)
    for (let i = 0; i < count; i++) {
      const a = i * slice
      path.moveTo(w / 2, h / 2)
      path.lineTo(w / 2 + Math.cos(a) * reach, h / 2 + Math.sin(a) * reach)
      path.lineTo(w / 2 + Math.cos(a + open) * reach, h / 2 + Math.sin(a + open) * reach)
      path.closePath()
    }
  },
  crosses(path, w, h, step, t) {
    const arm = step * 0.24
    eachCell(w, h, step, (x, y) => {
      path.moveTo(x - arm, y)
      path.lineTo(x + arm, y)
      path.moveTo(x, y - arm)
      path.lineTo(x, y + arm)
    })
    return thin(step, t)
  },
  checks(path, w, h, step, t) {
    const side = step * (0.25 + 0.75 * t)
    for (let y = 0, row = 0; y < h; y += step, row++)
      for (let x = (row % 2) * step; x < w; x += 2 * step)
        path.rect(x + (step - side) / 2, y + (step - side) / 2, side, side)
  },
  triangles(path, w, h, step, t) {
    const r = step * (0.12 + 0.38 * t)
    eachCell(w, h, step, (x, y) => {
      path.moveTo(x, y - r)
      path.lineTo(x + r * 0.87, y + r / 2)
      path.lineTo(x - r * 0.87, y + r / 2)
      path.closePath()
    })
  },
  hexagons(path, w, h, step, t) {
    const side = step / Math.sqrt(3)
    // three edges per cell: the neighbours draw the rest
    for (let y = 0, row = 0; y < h + 2 * side; y += 1.5 * side, row++)
      for (let x = row % 2 ? step / 2 : 0; x < w + step; x += step) {
        path.moveTo(x - step / 2, y + side / 2)
        path.lineTo(x - step / 2, y - side / 2)
        path.lineTo(x, y - side)
        path.lineTo(x + step / 2, y - side / 2)
      }
    return thin(step, t)
  },
}

function drawPattern(ctx: Ctx, { width, height }: Size, s: Style) {
  if (s.pattern === 'none') return
  const t = s.patternSize / 100
  const step = (1000 / s.patternCount) * unitOf(width, height)
  const light = luminance(s.fill === 'solid' ? s.solid : mix(s.from, s.to))
  ctx.save()
  if (s.pattern === 'noise') {
    const side = (step / 2) * NOISE_SIDE
    ctx.globalAlpha = (s.patternOpacity / 100) * 0.5
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(noise(light > 0.4 ? 0 : 255, 0.1 + 0.5 * t), 0, 0, side, side)
  } else {
    ctx.fillStyle = ctx.strokeStyle = light > 0.15 ? '#000' : '#fff'
    ctx.globalAlpha = (s.patternOpacity / 100) * 0.3
    const path = new Path2D()
    const line = TRACERS[s.pattern](path, width, height, step, t, s.patternCount)
    if (line) {
      ctx.lineWidth = line
      ctx.stroke(path)
    } else {
      ctx.fill(path)
    }
  }
  ctx.restore()
}

// offset, blur (in units) and alpha of the main shadow
const SHADOW: Record<Exclude<Shadow, 'none'>, [number, number, number]> = {
  low: [10, 28, 0.28],
  medium: [22, 64, 0.42],
  high: [35, 112, 0.6],
}

function drawShadow(ctx: Ctx, { width, height }: Size, s: Style, l: Layout) {
  if (s.shadow === 'none') return
  const [offset, blur, alpha] = SHADOW[s.shadow]
  ctx.save()
  // only outside the window, so transparent images do not turn dark; 1px overlap hides the seam
  const hole = new Path2D()
  hole.rect(0, 0, width, height)
  hole.roundRect(l.x + 1, l.y + 1, Math.max(0, l.width - 2), Math.max(0, l.bar + l.height - 2), l.radius)
  ctx.clip(hole, 'evenodd')
  const box = new Path2D()
  box.roundRect(l.x, l.y, l.width, l.bar + l.height, l.radius)
  for (const [dy, b, a] of [
    [offset, blur, alpha],
    [6, 15, alpha * 0.4],
  ]) {
    // the box itself is drawn off-canvas: only its shadow lands inside
    const away = 2 * width + 2 * height
    ctx.shadowColor = `rgb(0 0 0 / ${a})`
    ctx.shadowBlur = b * l.unit
    ctx.shadowOffsetX = away
    ctx.shadowOffsetY = dy * l.unit
    ctx.translate(-away, 0)
    ctx.fill(box)
    ctx.translate(away, 0)
  }
  ctx.restore()
}

// lucide outlines on a 24px grid
const ICONS = {
  back: 'm15 18-6-6 6-6',
  forward: 'm9 18 6-6-6-6',
  lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2M7 11V7a5 5 0 0 1 10 0v4',
  reload: 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5',
  share: 'M12 2v13m4-9-4-4-4 4M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8',
  plus: 'M5 12h14M12 5v14',
  copy: 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
  minimize: 'M5 12h14',
  maximize: 'M5 5h14v14H5z',
  close: 'M18 6 6 18M6 6l12 12',
}

function drawIcon(ctx: Ctx, name: keyof typeof ICONS, x: number, y: number, size: number) {
  ctx.save()
  ctx.translate(x, y - size / 2)
  ctx.scale(size / 24, size / 24)
  ctx.lineWidth = 2
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(ICONS[name]))
  ctx.restore()
}

function ellipsize(ctx: Ctx, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let cut = text.length
  while (cut > 0 && ctx.measureText(`${text.slice(0, cut)}…`).width > max) cut--
  return cut ? `${text.slice(0, cut)}…` : ''
}

function drawBar(ctx: Ctx, s: Style, l: Layout, bar: Content['bar']) {
  if (s.bar === 'none') return
  const k = l.bar / 30
  const right = l.x + l.width
  const middle = l.x + l.width / 2
  const cy = l.y + l.bar / 2
  const text = s.barText.trim()
  ctx.save()
  ctx.fillStyle = bar.background
  // 1px overlap avoids a hairline between bar and content
  ctx.fillRect(l.x, l.y, l.width, l.bar + 1)
  ctx.fillStyle = ctx.strokeStyle = bar.ink
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'

  if (s.bar === 'windows') {
    ctx.globalAlpha = 0.62
    ;(['close', 'maximize', 'minimize'] as const).forEach((name, i) =>
      drawIcon(ctx, name, right - (24 + i * 27) * k, cy, (name === 'maximize' ? 10 : 12) * k),
    )
    ctx.globalAlpha = 0.83
    ctx.textAlign = 'left'
    ctx.font = `500 ${10 * k}px Poppins, sans-serif`
    ctx.fillText(ellipsize(ctx, text, l.width - 110 * k), l.x + 14 * k, cy)
  } else {
    ;['#EC6A5E', '#F4BF4F', '#61C554'].forEach((color, i) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(l.x + (18.5 + i * 15) * k, cy, 4.5 * k, 0, 2 * Math.PI)
      ctx.fill()
    })
    ctx.fillStyle = bar.ink
    if (s.bar === 'macos') {
      ctx.globalAlpha = 0.83
      ctx.font = `600 ${10 * k}px Poppins, sans-serif`
      ctx.fillText(ellipsize(ctx, text, l.width - 140 * k), middle, cy)
    } else {
      // narrow windows keep only the traffic lights and the address
      const wide = l.width > 330 * k
      const side = (wide ? 108 : 64) * k
      const field = Math.max(0, Math.min(Math.max(170 * k, l.width * 0.3), l.width - 2 * side))
      ctx.globalAlpha = 0.62
      if (wide) {
        drawIcon(ctx, 'back', l.x + 68 * k, cy, 12 * k)
        drawIcon(ctx, 'forward', l.x + 86 * k, cy, 12 * k)
        ;(['copy', 'plus', 'share'] as const).forEach((name, i) =>
          drawIcon(ctx, name, right - (26 + i * 21) * k, cy, 12 * k),
        )
      }
      ctx.globalAlpha = 0.09
      ctx.beginPath()
      ctx.roundRect(middle - field / 2, cy - 9.5 * k, field, 19 * k, 6 * k)
      ctx.fill()
      ctx.globalAlpha = 0.62
      drawIcon(ctx, 'lock', middle - field / 2 + 7 * k, cy, 8 * k)
      drawIcon(ctx, 'reload', middle + field / 2 - 15 * k, cy, 8 * k)
      ctx.globalAlpha = 0.83
      ctx.font = `500 ${9.5 * k}px Poppins, sans-serif`
      ctx.fillText(ellipsize(ctx, text, field - 40 * k), middle, cy)
    }
  }
  ctx.restore()
}

export type BackgroundCache = { key: string; canvas?: OffscreenCanvas }

function backgroundKey({ width, height }: Size, s: Style) {
  const { fill, solid, from, to, gradient, angle, pattern, patternCount, patternOpacity, patternSize } = s
  const parts = [
    width,
    height,
    fill,
    solid,
    from,
    to,
    gradient,
    angle,
    pattern,
    patternCount,
    patternOpacity,
    patternSize,
  ]
  return JSON.stringify(parts)
}

// single drawing path for preview and export; the cache only serves the preview
export function render(
  ctx: Ctx,
  size: Size,
  s: Style,
  content: Content | null,
  cache?: BackgroundCache,
): Layout | null {
  const { width, height } = size
  ctx.clearRect(0, 0, width, height)
  if (cache) {
    const key = backgroundKey(size, s)
    if (cache.key !== key) {
      cache.canvas ??= new OffscreenCanvas(width, height)
      // assigning the size also clears it
      cache.canvas.width = width
      cache.canvas.height = height
      const layer = cache.canvas.getContext('2d')!
      fillBackground(layer, size, s)
      drawPattern(layer, size, s)
      cache.key = key
    }
    ctx.drawImage(cache.canvas!, 0, 0)
  } else {
    fillBackground(ctx, size, s)
    drawPattern(ctx, size, s)
  }
  if (!content) return null

  const l = layoutWindow(size, s, content)
  drawShadow(ctx, size, s, l)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(l.x, l.y, l.width, l.bar + l.height, l.radius)
  ctx.clip()
  drawBar(ctx, s, l, content.bar)
  content.draw(ctx, l.x, l.y + l.bar, l.width, l.height)
  ctx.restore()
  return l
}
