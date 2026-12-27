import { hex, type Rgba } from './color'
import { LANGS, THEMES, type Lang, type ThemeId } from './languages'

export const RATIOS = ['16:9', '9:16', '4:3', '3:4', '1:1', '5:4'] as const
export const BARS = ['none', 'macos', 'windows', 'browser'] as const
export const PATTERNS = [
  'none',
  'dots',
  'grid',
  'stripes',
  'diagonals',
  'waves',
  'zigzag',
  'circles',
  'rays',
  'crosses',
  'checks',
  'triangles',
  'hexagons',
  'noise',
] as const
export const SHADOWS = ['none', 'low', 'medium', 'high'] as const
export const FORMATS = ['png', 'jpg', 'webp'] as const
export const RESOLUTIONS = ['800x600', '1280x720', '1920x1080', '600x800', '720x1280', '1080x1920'] as const

export type Ratio = (typeof RATIOS)[number]
export type Bar = (typeof BARS)[number]
export type Pattern = (typeof PATTERNS)[number]
export type Shadow = (typeof SHADOWS)[number]
export type Format = (typeof FORMATS)[number]
export type Resolution = (typeof RESOLUTIONS)[number]
export type Page = 'image' | 'code'

export type Style = {
  ratio: Ratio
  bar: Bar
  barText: string
  fill: 'solid' | 'gradient'
  solid: Rgba
  from: Rgba
  to: Rgba
  gradient: 'linear' | 'radial'
  angle: number
  pattern: Pattern
  patternCount: number
  patternOpacity: number
  patternSize: number
  padding: number
  zoom: number
  radius: number
  shadow: Shadow
  format: Format
  resolution: Resolution
  lang: Lang
  theme: ThemeId
  lineNumbers: boolean
}

// [min, max] per numeric setting, shared by sliders and storage validation
export const LIMITS = {
  angle: [0, 360],
  patternCount: [4, 60],
  patternOpacity: [0, 100],
  patternSize: [0, 100],
  padding: [0, 20],
  zoom: [50, 150],
  radius: [0, 128],
} as const

export const BAR_TEXT_MAX = 80

export const SWATCHES = (
  '#FCE7F3 #FEE2E2 #FEF3C7 #ECFCCB #CDE4CE #CFFAFE #DBEAFE #E0E7FF #F3E8FF ' +
  '#F87171 #FB923C #FACC15 #4ADE80 #2DD4BF #38BDF8 #818CF8 #C084FC #F472B6 ' +
  '#FFFFFF #E5E5E5 #A3A3A3 #525252 #0A0A0A #B91C1C #B45309 #15803D #1D4ED8'
)
  .split(' ')
  .map(hex)

export const GRADIENTS = (
  '#4568DC-#B06AB3 #A78BFA-#6D28D9 #A21CF0-#4A00FF #4F46E5-#FBC2A0 #22B8E6-#F0557A #4A90E2-#E573B5 ' +
  '#F5277E-#12B5FF #FF4D6D-#4361FF #E879F9-#A21CAF #FF0F7B-#3A0CA3 #F472B6-#BE185D #FB7185-#BE123C ' +
  '#FF8A3D-#C2410C #FF6F91-#FFD93D #FBBF24-#B45309 #4ADE80-#15803D #0FD3FF-#A0FFA0 #0A00C8-#00E08A'
)
  .split(' ')
  .map((pair) => {
    const [from, to] = pair.split('-').map(hex)
    return { from, to }
  })

const base: Style = {
  ratio: '4:3',
  bar: 'browser',
  barText: '',
  fill: 'solid',
  solid: hex('#CDE4CE'),
  from: hex('#4568DC'),
  to: hex('#B06AB3'),
  gradient: 'linear',
  angle: 140,
  pattern: 'stripes',
  patternCount: 36,
  patternOpacity: 40,
  patternSize: 60,
  padding: 8,
  zoom: 100,
  radius: 64,
  shadow: 'high',
  format: 'png',
  resolution: '1920x1080',
  lang: 'typescript',
  theme: 'one-dark-pro',
  lineNumbers: true,
}

export const DEFAULTS: Record<Page, Style> = {
  image: base,
  code: {
    ...base,
    ratio: '16:9',
    bar: 'macos',
    fill: 'gradient',
    from: hex('#4A90E2'),
    to: hex('#E573B5'),
    pattern: 'none',
  },
}

const oneOf = <T>(list: readonly T[], value: unknown, fallback: T) =>
  list.includes(value as T) ? (value as T) : fallback

function numberIn([min, max]: readonly [number, number], value: unknown, fallback: number) {
  return typeof value === 'number' && value >= min && value <= max ? value : fallback
}

function color(value: unknown, fallback: Rgba): Rgba {
  if (!value || typeof value !== 'object') return fallback
  const c = value as Record<string, unknown>
  return {
    r: numberIn([0, 255], c.r, fallback.r),
    g: numberIn([0, 255], c.g, fallback.g),
    b: numberIn([0, 255], c.b, fallback.b),
    a: numberIn([0, 1], c.a, fallback.a),
  }
}

// localStorage is untrusted: any unknown or out-of-range field falls back
export function parseStyle(json: string | null, d: Style): Style {
  let raw: Record<string, unknown>
  try {
    const value: unknown = JSON.parse(json ?? '')
    if (!value || typeof value !== 'object') return d
    raw = value as Record<string, unknown>
  } catch {
    return d
  }
  return {
    ratio: oneOf(RATIOS, raw.ratio, d.ratio),
    bar: oneOf(BARS, raw.bar, d.bar),
    barText: typeof raw.barText === 'string' ? raw.barText.slice(0, BAR_TEXT_MAX) : d.barText,
    fill: oneOf(['solid', 'gradient'], raw.fill, d.fill),
    solid: color(raw.solid, d.solid),
    from: color(raw.from, d.from),
    to: color(raw.to, d.to),
    gradient: oneOf(['linear', 'radial'], raw.gradient, d.gradient),
    angle: numberIn(LIMITS.angle, raw.angle, d.angle),
    pattern: oneOf(PATTERNS, raw.pattern, d.pattern),
    patternCount: numberIn(LIMITS.patternCount, raw.patternCount, d.patternCount),
    patternOpacity: numberIn(LIMITS.patternOpacity, raw.patternOpacity, d.patternOpacity),
    patternSize: numberIn(LIMITS.patternSize, raw.patternSize, d.patternSize),
    padding: numberIn(LIMITS.padding, raw.padding, d.padding),
    zoom: numberIn(LIMITS.zoom, raw.zoom, d.zoom),
    radius: numberIn(LIMITS.radius, raw.radius, d.radius),
    shadow: oneOf(SHADOWS, raw.shadow, d.shadow),
    format: oneOf(FORMATS, raw.format, d.format),
    resolution: oneOf(RESOLUTIONS, raw.resolution, d.resolution),
    lang: oneOf(Object.keys(LANGS) as Lang[], raw.lang, d.lang),
    theme: oneOf(Object.keys(THEMES) as ThemeId[], raw.theme, d.theme),
    lineNumbers: typeof raw.lineNumbers === 'boolean' ? raw.lineNumbers : d.lineNumbers,
  }
}
