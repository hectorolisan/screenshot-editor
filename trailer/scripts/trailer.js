// Everything that moves. `draw(t)` paints what depends only on the time; GSAP does the entrances of the text.
// The pictures and the interface come from the editor itself (window.SE). The times match scripts/soundtrack.mjs.
const tl = gsap.timeline({ paused: true })
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const V = document.documentElement.dataset.resolution === 'portrait' // for phones
const [W, H] = V ? [1080, 1920] : [1920, 1080]
const [AW, AH] = V ? [1080, 1240] : [1600, 1000] // the editor
const RATIO = V ? '9:16' : '16:9'
for (const c of $$('canvas.full')) Object.assign(c, { width: W, height: H })
const DUR = 37
const INK = '#0a0a0a'
const { SWATCHES, GRADIENTS, PATTERNS, DEFAULTS, THEMES, LANGS, hex, render } = SE

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const span = (t, a, b) => clamp((t - a) / (b - a))
const mix = (a, b, p) => a + (b - a) * p
const lin = (p) => p
const smooth = (p) => p * p * (3 - 2 * p)
const inc = (p) => p ** 3
const out = (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p))
const inout = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2)
const back = (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Value at `t` of rows [time, ...values, ease]; the ease is the one that arrives to the row. */
function keys(rows, t) {
  const n = rows[0].length - 1
  let i = rows.findIndex((r) => r[0] > t)
  if (i === 0) return rows[0].slice(1, n)
  if (i < 0) return rows.at(-1).slice(1, n)
  const [a, b] = [rows[i - 1], rows[i]]
  const p = b[n](span(t, a[0], b[0]))
  return a.slice(1, n).map((v, k) => mix(v, b[k + 1], p))
}

function el(parent, cls, css = '', html = '', tag = 'div') {
  const e = document.createElement(tag)
  e.className = cls
  e.style.cssText = css
  e.innerHTML = html
  parent.appendChild(e)
  return e
}

function canvasOf(width, height) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

/** Box of an element on the film, with its 3D already applied. */
function rectOf(e) {
  const root = $('#root').getBoundingClientRect()
  const k = W / root.width
  const r = e.getBoundingClientRect()
  return { x: (r.left - root.left) * k, y: (r.top - root.top) * k, w: r.width * k, h: r.height * k }
}

/** Box of an element inside a flat ancestor, before any transform. */
function boxIn(e, root) {
  let x = 0
  let y = 0
  for (let n = e; n && n !== root; n = n.offsetParent) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  return { x, y, w: e.offsetWidth, h: e.offsetHeight }
}

// ---------------- the editor's own drawing ----------------
const NONE = { r: 0, g: 0, b: 0, a: 0 }
const shotOf = (name) => {
  const img = $('#' + name)
  return {
    width: 1600,
    height: 1000,
    bar: SE.IMAGE_BAR,
    draw(c, x, y, w, h) {
      c.imageSmoothingQuality = 'high'
      c.drawImage(img, x, y, w, h)
    },
  }
}
const SHOT = Object.fromEntries(['alisios', 'tajinaste', 'guagua', 'calima'].map((n) => [n, shotOf(n)]))
const paint = (canvas, style, content, cache) =>
  render(canvas.getContext('2d'), { width: canvas.width, height: canvas.height }, style, content, cache)
const solid = (color, pattern = 'none', rest = {}) => ({
  ...DEFAULTS.image,
  fill: 'solid',
  solid: hex(color),
  pattern,
  ...rest,
})
const gradient = (k, pattern = 'none', rest = {}) => ({
  ...DEFAULTS.image,
  ...GRADIENTS[k],
  fill: 'gradient',
  pattern,
  ...rest,
})
/** Shadow of a window over nothing: the one of the renderer takes the alpha of the background. */
function shadow(canvas, l) {
  const c = canvas.getContext('2d')
  c.save()
  c.globalCompositeOperation = 'destination-over'
  c.shadowColor = 'rgb(0 0 0 / 0.6)'
  c.shadowBlur = 112 * l.unit
  c.shadowOffsetY = 35 * l.unit
  c.beginPath()
  c.roundRect(l.x, l.y, l.width, l.bar + l.height, l.radius)
  c.fill()
  c.restore()
}
/** Content that keeps its size and paints nothing. */
const blank = (c) => ({ ...c, draw() {} })

// Pictures that do not change are drawn once.
const still = new Map()
function picture(key, make) {
  if (!still.has(key)) still.set(key, make())
  return still.get(key)
}
const sheet = (style, content = null) =>
  picture(JSON.stringify(style) + (content?.id ?? ''), () => {
    const c = canvasOf(W, H)
    paint(c, style, content)
    return c
  })

// ---------------- viewfinder and shutter, over everything ----------------
const over = $('#over').getContext('2d')
function finder({ x, y, w, h }, arm, width, r, color = '#fff', alpha = 1) {
  const c = over
  c.save()
  c.globalAlpha = alpha
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = c.lineJoin = 'round'
  for (const [px, py, sx, sy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x + w, y + h, -1, -1],
    [x, y + h, 1, -1],
  ]) {
    c.beginPath()
    c.moveTo(px, py + sy * arm)
    c.lineTo(px, py + sy * r)
    c.quadraticCurveTo(px, py, px + sx * r, py)
    c.lineTo(px + sx * arm, py)
    c.stroke()
  }
  c.restore()
}
const grow = ({ x, y, w, h }, m) => ({ x: x - m, y: y - m, w: w + 2 * m, h: h + 2 * m })
const mixRect = (a, b, p) => ({ x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), w: mix(a.w, b.w, p), h: mix(a.h, b.h, p) })
const FULL = { x: 50, y: 50, w: W - 100, h: H - 100 }

/** Eight blades around a hole of radius `r`. */
function iris(r, turn) {
  if (r >= 1300) return
  const c = over
  const at = (k, d) => [W / 2 + Math.cos((k * Math.PI) / 4 + turn) * d, H / 2 + Math.sin((k * Math.PI) / 4 + turn) * d]
  c.fillStyle = INK
  c.beginPath()
  c.rect(0, 0, W, H)
  for (let k = 8; k >= 0; k--) c[k === 8 ? 'moveTo' : 'lineTo'](...at(k, r))
  c.fill('evenodd')
  c.strokeStyle = '#34343a'
  c.lineWidth = 4
  for (let k = 0; k < 8; k++) {
    c.beginPath()
    c.moveTo(...at(k, r))
    c.lineTo(...at(k + 1.7, r + 1500))
    c.stroke()
  }
}
// time it is shut, seconds to close, seconds to open
const SHUTTERS = [
  [4, 0.24, 0.4],
  [24.5, 0.1, 0.22],
  [27.5, 0.1, 0.22],
]
function shutter(t) {
  for (const [at, a, b] of SHUTTERS)
    if (t > at - a && t < at + b) {
      const p = t < at ? 1 - span(t, at - a, at) ** 0.7 : span(t, at, at + b) ** 1.6
      iris(p * 1300, p * 1.4)
    }
}

// ---------------- background ----------------
const bg = $('#bg').getContext('2d')
const CREAM = '#fff4d6'
const APP_BG = solid('#C7D2FE', 'dots', { patternCount: 34, patternSize: 62, patternOpacity: 45 })
const WEB_BG = solid('#F472B6', 'waves', { patternCount: 18, patternSize: 60, patternOpacity: 50 })
const URL_BG = solid('#67E8F9', 'zigzag', { patternCount: 20, patternSize: 62, patternOpacity: 45 })
const RATIO_BG = solid('#1D4ED8', 'crosses', { patternCount: 22, patternSize: 55, patternOpacity: 60 })
const CODE_THEMES = ['one-dark-pro', 'github-light-default', 'dracula', 'nord', 'tokyo-night', 'github-dark-default']
const CODE_BG = [
  gradient(5, 'grid', { patternCount: 26, patternSize: 40, patternOpacity: 40 }),
  gradient(14, 'diagonals', { patternCount: 24, patternOpacity: 40 }),
  gradient(8, 'circles', { patternCount: 20, patternOpacity: 40 }),
  gradient(16, 'hexagons', { patternCount: 18, patternOpacity: 55 }),
  gradient(9, 'rays', { patternCount: 30, patternOpacity: 45 }),
  gradient(12, 'checks', { patternCount: 24, patternOpacity: 45 }),
]
const SLAMS = [
  ['Gratis.', solid('#FACC15', 'rays', { patternCount: 28, patternOpacity: 40 }), INK],
  ['Sin cuentas.', solid('#1D4ED8', 'triangles', { patternCount: 20, patternOpacity: 55 }), '#fff'],
  ['Sin servidor.', solid('#4ADE80', 'checks', { patternCount: 20, patternOpacity: 40 }), INK],
  ['Open source.', solid('#B91C1C', 'diagonals', { patternCount: 20, patternOpacity: 55 }), '#fff'],
]
const themeAt = (t) => clamp(Math.floor((t - 20) / 0.25) + 1, 0, 5)
const themeTime = (k) => 20 + (k - 1) * 0.25

function wipe(c, p, draw) {
  if (p <= 0) return
  c.save()
  c.beginPath()
  const x = mix(-500, W + 100, p)
  c.moveTo(0, 0)
  c.lineTo(x + 400, 0)
  c.lineTo(x, H)
  c.lineTo(0, H)
  c.clip()
  draw()
  c.restore()
}
function hole(c, x, y, r, draw) {
  if (r <= 0) return
  c.save()
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.clip()
  draw()
  c.restore()
}

const NAMES = {
  dots: 'Puntos',
  grid: 'Cuadrícula',
  stripes: 'Rayas',
  diagonals: 'Diagonales',
  waves: 'Ondas',
  zigzag: 'Zigzag',
  circles: 'Círculos',
  rays: 'Rayos',
  crosses: 'Cruces',
  checks: 'Cuadros',
  triangles: 'Triángulos',
  hexagons: 'Hexágonos',
  noise: 'Ruido',
}
const PATS = PATTERNS.filter((p) => p !== 'none')
// neighbours are close in light, so the quick cuts do not strobe
const HUES =
  '#F9A8D4 #FDA4AF #FDBA74 #FCD34D #BEF264 #86EFAC #5EEAD4 #67E8F9 #7DD3FC #93C5FD #A5B4FC #C4B5FD #F0ABFC'.split(' ')

function background(t) {
  const c = bg
  const put = (style) => () => c.drawImage(sheet(style), 0, 0)
  c.fillStyle = t < 12 ? CREAM : INK
  c.fillRect(0, 0, W, H)
  if (t < 12) hole(c, W / 2, H / 2, 1250 * inc(span(t, 7.95, 8.3)), put(APP_BG))
  else if (t < 16) {
    const k = Math.min(12, Math.floor((t - 12) / 0.25))
    const age = t - 12 - k * 0.25
    const kick = Math.exp(-age / 0.09)
    const last = k === 12 ? inout(span(t, 15.25, 16)) : 0
    render(
      c,
      { width: W, height: H },
      solid(HUES[k], PATS[k], {
        patternCount: mix(17, 12, out(span(age, 0, 0.25))) * mix(1, 1.8, last),
        patternSize: clamp(42 + 58 * kick, 0, 100),
        patternOpacity: 72,
      }),
      null,
    )
  } else if (t < 18) put(RATIO_BG)()
  else if (t < 22) {
    const k = themeAt(t)
    put(CODE_BG[Math.max(0, k - 1)])()
    wipe(c, k ? out(span(t, themeTime(k), themeTime(k) + 0.25)) : 1, put(CODE_BG[k]))
  } else if (t < 28) {
    put(WEB_BG)()
    wipe(c, inout(span(t, 24.9, 25.4)), put(URL_BG))
  } else if (t < 30) put(SLAMS[Math.min(3, Math.floor((t - 28) * 2))][1])()
  else if (t >= 32) {
    const rings = solid('#FCE7F3', 'circles', {
      patternCount: 30 - 9 * out(span(t, 32, 33.4)) - (t - 32) * 0.9,
      patternSize: 44 + 14 * Math.exp(-((t - 32) % 1) / 0.25),
      patternOpacity: 42,
    })
    hole(c, W / 2, TILE.y + 130, (V ? 1700 : 1400) * inc(span(t, 31.98, 32.3)), () =>
      render(c, { width: W, height: H }, rings, null),
    )
  }
}

// ---------------- S1: as it comes (0-4) ----------------
// The same style and place for the dull picture and the good one.
const HERO = gradient(13, 'rays', {
  ratio: RATIO,
  bar: 'browser',
  barText: 'alisios.example',
  padding: V ? 7 : 17,
  patternCount: 26,
  patternSize: 60,
  patternOpacity: 34,
})
const PLACE = SE.layoutWindow({ width: W, height: H }, HERO, SHOT.alisios)
Object.assign($('#raw').style, {
  left: PLACE.x + 'px',
  top: PLACE.y + PLACE.bar + 'px',
  width: PLACE.width + 'px',
  height: PLACE.height + 'px',
})
{
  const chars = [...'Tu captura se ve así.'].map((ch, k) =>
    el($('#before'), 'ch', '', ch, V && k === 10 ? 'br' : 'span'),
  )
  chars.forEach((e, k) => tl.set(e, { visibility: 'visible' }, 0.5 + k * 0.055))
}
function cold(t) {
  const drop = span(t, 0, 0.24)
  const squeeze = smooth(span(t, 3.45, 3.95))
  $('#raw').style.transform =
    `translateY(${(1 - drop ** 2) * -900}px) rotate(${(1 - drop) * -5 + 2.2 * Math.exp(-Math.max(0, t - 0.24) / 0.12) * (t > 0.24)}deg) scale(${mix(1, 0.93, squeeze)})`
  $('#before').style.opacity = 1 - span(t, 3.5, 3.8)
}
function coldFinder(t) {
  if (t < 2 || t > 4) return
  const box = rectOf($('#raw'))
  const p = back(span(t, 2, 2.5))
  const hunt = t > 2.5 && t < 3.5 ? 10 * Math.abs(Math.sin((t - 2.5) * Math.PI * 2)) : 0
  const lock = 16 * smooth(span(t, 3.4, 3.5))
  finder(mixRect({ x: -160, y: -160, w: W + 320, h: H + 320 }, grow(box, 34 + hunt - lock), p), 92, 14, 26, INK)
}

// ---------------- S2: the layers (4-8) ----------------
const LAYERS = ['Fondo', 'Patrón', 'Sombra', 'Marco', 'Tu captura']
const layers = LAYERS.map((_, k) => {
  const c = canvasOf(W, H)
  $('#stack').appendChild(c)
  const mark = el($('#stack'), '', `left:${PLACE.x + PLACE.width - 30}px;top:${PLACE.y + 80}px`, '', 'i')
  const tag = el($('#tags'), 'abs tag big', '', LAYERS[k])
  return { c, mark, tag }
})
let cut = false
function cutLayers() {
  if (cut) return
  cut = true
  const bare = { ...HERO, fill: 'solid', solid: NONE, pattern: 'none' }
  const flat = { ...bare, shadow: 'none' }
  paint(layers[0].c, { ...HERO, pattern: 'none' }, null)
  // black over clear, as the renderer picks the ink from the colour behind
  paint(layers[1].c, { ...bare, pattern: HERO.pattern }, null)
  const hollow = PLACE
  shadow(layers[2].c, hollow)
  const box = new Path2D()
  box.roundRect(hollow.x, hollow.y, hollow.width, hollow.bar + hollow.height, hollow.radius)
  const only = layers[2].c.getContext('2d')
  only.globalCompositeOperation = 'destination-out'
  only.fill(box)
  paint(layers[3].c, flat, blank(SHOT.alisios))
  const rim = layers[3].c.getContext('2d')
  rim.clip(box)
  rim.strokeStyle = SE.IMAGE_BAR.background
  rim.lineWidth = 14
  rim.stroke(box)
  paint(layers[4].c, flat, SHOT.alisios)
  layers[4].c.getContext('2d').clearRect(0, 0, W, hollow.y + hollow.bar)
}
for (const word of ['Puede ', 'verse ', 'así.']) {
  el($('#after'), '', '', word, 'span')
  if (V && word === 'Puede ') el($('#after'), '', '', '', 'br')
}
tl.fromTo(
  '#after span',
  { opacity: 0, y: 120, scale: 1.5 },
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(2)', stagger: 0.09 },
  4.12,
)
tl.to('#after span', { opacity: 0, y: -160, duration: 0.22, ease: 'power2.in', stagger: 0.03 }, 4.92)

const STACK = [
  [4, 0, 0, 1.22, 0, 0, 0, lin],
  [4.95, 0, 0, 1, 0, 0, 0, out],
  ...(V
    ? [
        [5.6, -170, 30, 0.44, 58, -26, 1.6, inout],
        [6.95, -170, 20, 0.46, 56, -16, 1.7, smooth],
      ]
    : [
        [5.6, -250, 60, 0.6, 52, -34, 1, inout],
        [6.95, -250, 50, 0.62, 50, -24, 1.08, smooth],
      ]),
]
function stack(t) {
  if (t < 4 || t >= 8) return
  cutLayers()
  const v = VIEW
  const home = [7.45, v.cx - W / 2, v.cy - H / 2, v.w / W, 0, 0, 0, inout]
  const [x, y, s, rx, rz, open] = keys([...STACK, home], t)
  $('#stack').style.transform = `translate(${x}px, ${y}px) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${s})`
  layers.forEach(({ c, mark, tag }, k) => {
    const at = 5.5 + k * 0.25
    const hop = t > at ? 90 * Math.exp(-(t - at) / 0.12) : 0
    const z = open * ((k - 1.6) * 165 + hop) + k * 0.2
    c.style.transform = mark.style.transform = `translateZ(${z}px)`
    const p = back(span(t, at, at + 0.3)) * (1 - span(t, 6.9, 7.05))
    tag.style.opacity = clamp(p)
    if (p <= 0) return
    const r = rectOf(mark)
    tag.style.transform = `translate(${r.x}px, ${r.y - 26}px)`
    tag.style.setProperty('--line', Math.max(0, ((V ? 740 : 1420) - r.x) * p) + 'px')
  })
  // the shot joins the card with a hit
  if (t > 7.9) $('#stack').style.visibility = 'hidden'
  else $('#stack').style.visibility = ''
}

// ---------------- the editor, live ----------------
const app = $('#app')
SE.mount($('#app .ui'))
const IMG = Object.fromEntries(Object.keys(SHOT).map((n) => [n, SE.imageOf($('#' + n), n + '.png')]))
const view = $('#view')
const viewCache = { key: '' }
const plate = el(app, 'full', `z-index:-1;width:100%;height:100%;background:${INK};border-radius:20px`)
const find = (s) => app.querySelector(s)
const PANELS = [
  [find('header'), 0, -700],
  [app.querySelectorAll('aside')[0], -1100, 0],
  [app.querySelectorAll('aside')[1], 1100, 0],
  [find('main footer'), 0, 700],
]
/** Middle and width of the canvas when it has the shape of the film and the editor is flat in the middle of the screen. */
const VIEW = (() => {
  const b = boxIn(view.parentElement, app)
  return {
    cx: (W - AW) / 2 + b.x + b.w / 2,
    cy: (H - AH) / 2 + b.y + b.h / 2,
    w: Math.min(b.w - 2, ((b.h - 2) * W) / H),
  }
})()

// from the edges of the editor to its canvas
const SHUT = V ? [180, 310, 170, 294] : [230, 324, 210, 308]
const cursors = [app, $('#browser')].map((plane) => ({
  ring: el(plane, 'ring'),
  arrow: el(
    plane,
    'cursor',
    '',
    '<svg viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15.5 L12.2 22.5 L15.4 21 L12.3 14.3 L19 14 Z" fill="#0a0a0a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  ),
}))
/** Moves a pointer along [time, x, y, ease]; `clicks` are the times it presses. */
function point({ arrow, ring }, path, clicks, t, color = '#fff') {
  const [x, y] = keys(path, t)
  const hit = clicks.findLast((c) => t >= c - 0.06)
  const press = hit === undefined ? 0 : Math.exp(-(((t - hit) / 0.07) ** 2))
  arrow.style.opacity = t > path[0][0] ? 1 : 0
  arrow.style.transform = `translate(${x - 6}px, ${y - 3}px) scale(${1 - 0.25 * press})`
  const p = hit === undefined ? 1 : span(t, hit, hit + 0.35)
  ring.style.opacity = t >= (hit ?? 99) ? 1 - p : 0
  ring.style.borderColor = color
  ring.style.transform = `translate(${x}px, ${y}px) scale(${0.2 + out(p)})`
}

const cameraOf = ([x, y, s, rx, ry, rz, oy]) =>
  `translate(${W / 2}px, ${H / 2 + oy}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s}) translate(${-x}px, ${-y}px)`
// time, point looked at, scale, turns, height on screen
const APP_SHOTS = V
  ? [
      [7.95, 540, 620, 1, 0, 0, 0, 0, lin],
      [8.35, 540, 620, 0.86, 14, -16, 3, -170, out],
      [9.2, 540, 620, 0.9, 10, -8, 2, -170, smooth],
      [9.65, 400, 900, 1.3, 11, 12, -1, -140, inout],
      [10.75, 400, 890, 1.36, 8, 8, -1, -140, smooth],
      [11.1, 690, 480, 1.3, 11, -12, 1, -140, inout],
      [12, 690, 490, 1.36, 7, -8, 1, -140, smooth],
    ]
  : [
      [7.95, 800, 500, 1, 0, 0, 0, 0, lin],
      [8.35, 800, 500, 0.86, 17, -18, 3, -40, out],
      [9.2, 800, 500, 0.9, 12, -8, 2, -40, smooth],
      [9.65, 610, 690, 1.42, 13, 13, -1, -30, inout],
      [10.75, 620, 680, 1.48, 9, 9, -1, -30, smooth],
      [11.1, 1010, 420, 1.42, 12, -13, 1, -30, inout],
      [12, 1000, 430, 1.5, 8, -9, 1, -30, smooth],
    ]
const APP_AGAIN = V
  ? [
      [25, 540, 620, 0.5, 65, 0, 12, 1700, lin],
      [25.5, 540, 620, 0.86, 11, -13, 2, -170, out],
      [26, 540, 620, 0.88, 8, -8, 1, -170, smooth],
      [26.4, 532, 640, 1.9, 10, 9, -1, -170, inout],
      [27.4, 532, 636, 2, 7, -7, 0, -170, smooth],
      [27.85, 540, 620, 0.88, 10, 12, -2, -170, out],
      [28, 540, 620, 0.89, 9, 10, -2, -170, smooth],
    ]
  : [
      [25, 800, 500, 0.5, 65, 0, 12, 1300, lin],
      [25.5, 800, 500, 0.9, 12, -13, 2, -40, out],
      [26, 800, 500, 0.92, 9, -8, 1, -40, smooth],
      [26.4, 792, 560, 1.85, 11, 9, -1, -50, inout],
      [27.4, 792, 556, 1.95, 7, -7, 0, -50, smooth],
      [27.85, 800, 500, 0.92, 11, 12, -2, -40, out],
      [28, 800, 500, 0.93, 10, 10, -2, -40, smooth],
    ]
const appPose = (t) => keys(t < 20 ? APP_SHOTS : APP_AGAIN, t)

const middle = (s, dx = 0.5, dy = 0.5) => {
  const b = boxIn(typeof s === 'string' ? find(s) : s, app)
  return [b.x + b.w * dx, b.y + b.h * dy]
}
const share = (name, v) => ({ padding: v / 20, radius: v / 128 })[name]
const PADDING = [
  [9.5, HERO.padding, lin],
  [9.75, V ? 20 : 2, smooth],
  [10, V ? 5 : 9, inout],
]
const RADIUS = [
  [10.1, 64, lin],
  [10.3, 0, smooth],
  [10.5, 128, inout],
]
const PICKS = [
  [11, 6],
  [11.25, 14],
  [11.5, 16],
  [11.75, 0],
] // time and gradient
const barAt = (t) => (t < 10.65 ? 'browser' : t < 10.85 ? 'macos' : 'windows')
let paths

function editor(t) {
  const first = t < 12
  app.style.display = (t >= 7.45 && first) || (t >= 25 && t < 28) ? '' : 'none'
  if (app.style.display) return
  const pose = appPose(t)
  app.style.transform = cameraOf(pose)
  const built = t >= 8 || !first
  app.style.overflow = built ? 'hidden' : 'visible'
  find('.ui > div').style.overflow = built ? 'hidden' : 'visible'
  // the ground of the editor opens from the canvas
  const shut = 1 - inout(span(t, 7.4, 7.9))
  plate.style.clipPath = built ? 'none' : `inset(${SHUT.map((v) => v * shut + 'px').join(' ')} round 20px)`
  app.style.boxShadow = built ? '0 60px 140px rgb(0 0 30 / 0.45), 0 0 0 2px rgb(255 255 255 / 0.14)' : 'none'

  if (first) {
    const pick = PICKS.findLast(([at]) => t >= at)
    const style = {
      ...HERO,
      padding: keys(PADDING, t)[0],
      radius: keys(RADIUS, t)[0],
      bar: barAt(t),
      ...(pick && GRADIENTS[pick[1]]),
    }
    state('image', style, IMG.alisios, null)
    board(style, SHOT.alisios)
    PANELS.forEach(([e, x, y], k) => {
      const p = 1 - out(span(t, 7.45 + k * 0.08, 8 + k * 0.05))
      e.style.transform = p > 0 ? `translate(${x * p}px, ${y * p}px)` : ''
    })
    paths ??= (() => {
      const slider =
        (name) =>
        ([at, v, ease]) => {
          const b = boxIn(find(`input[aria-label="${name === 'padding' ? 'Padding' : 'Radio'}"]`), app)
          return [at, b.x + b.w * clamp(share(name, v), 0.03, 0.97), b.y + b.h * 0.6, ease]
        }
      const swatches = find('[aria-label="Gradientes"]').children
      return [
        [9, 900, 1300, lin],
        ...PADDING.map(slider('padding')).map((r, k) => (k ? r : [...r.slice(0, 3), inout])),
        ...RADIUS.map(slider('radius')).map((r, k) => (k ? r : [...r.slice(0, 3), inout])),
        [10.64, ...middle('button[title="macOS"]'), inout],
        [10.72, ...middle('button[title="macOS"]'), lin],
        [10.84, ...middle('button[title="Windows"]'), inout],
        [10.88, ...middle('button[title="Windows"]'), lin],
        ...PICKS.flatMap(([at, k]) => [
          [at - 0.02, ...middle(swatches[k]), inout],
          [at + 0.08, ...middle(swatches[k]), lin],
        ]),
      ]
    })()
    point(cursors[0], paths, [10.65, 10.85, ...PICKS.map(([at]) => at)], t)
    return
  }

  for (const [e] of PANELS) e.style.transform = ''
  const landed = t >= 25.5
  const mint = { ...DEFAULTS.image, ratio: RATIO, barText: 'tajinaste.example', padding: V ? 5 : 9, patternOpacity: 50 }
  const warm = {
    ...mint,
    ...GRADIENTS[4],
    fill: 'gradient',
    barText: 'calima.example',
    bar: 'macos',
    pattern: 'circles',
    patternCount: 24,
  }
  if (t < 26) state('image', mint, IMG.tajinaste, null)
  else if (t < 27) state('image', mint, null, null)
  else if (t < 27.5) state('image', mint, null, { step: 'capturing', host: 'calima.example' })
  else state('image', warm, IMG.calima, null)
  if (t < 26) board(mint, landed ? SHOT.tajinaste : null)
  else if (t < 27.5) board(mint, null)
  else board(warm, SHOT.calima)

  const input = find('main form input')
  if (input) {
    const url = 'https://calima.example'
    input.value = url.slice(0, Math.floor(url.length * span(t, 26.3, 26.8)))
    const go = middle('main form button')
    goAt ??= go
  }
  if (t >= 26 && goAt)
    point(
      cursors[0],
      [
        [26.35, 1500, 900, lin],
        [26.93, ...goAt, inout],
        [27.2, ...goAt, lin],
        [27.6, 1500, 1300, inc],
      ],
      [27],
      t,
    )
  else cursors[0].arrow.style.opacity = cursors[0].ring.style.opacity = 0
}
let goAt

let shown = ''
function state(page, style, image, capture) {
  const round = Object.fromEntries(
    Object.entries(style).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v]),
  )
  const key = JSON.stringify([page, round, image?.name, capture])
  if (key === shown) return
  shown = key
  SE.show({ page, styles: { image: round, code: DEFAULTS.code }, image, capture })
}
/** The canvas of the editor, at twice its size. */
function board(style, content) {
  const room = view.parentElement
  const w = Math.min(room.clientWidth - 2, ((room.clientHeight - 2) * W) / H)
  const h = (w * H) / W
  if (view.width !== Math.round(w * 2)) {
    view.width = Math.round(w * 2)
    view.height = Math.round(h * 2)
    view.style.width = w + 'px'
    view.style.height = h + 'px'
  }
  return paint(view, style, content, viewCache)
}

// ---------------- S4: thirteen patterns (12-16) ----------------
function patterns(t) {
  if (t < 12 || t >= 16) return
  const k = Math.min(12, Math.floor((t - 12) / 0.25))
  const last = t >= 15.5
  const age = last ? t - 15.5 : t - 12 - k * 0.25
  const e = $('#name')
  e.innerHTML = last ? `13${V ? '<br>' : ' '}patrones` : NAMES[PATS[k]]
  if (V) e.style.fontSize = Math.min(340, 1850 / (last ? 8 : e.textContent.length)) + 'px'
  e.style.transform = `scale(${(last ? 0.8 : 0.92) + 0.22 * Math.exp(-age / 0.05) + age * 0.12}) rotate(${(k % 2 ? 1 : -1) * 3 * Math.exp(-age / 0.06)}deg)`
}

// ---------------- S5: six ratios (16-18) ----------------
const RATIOS = [
  ['16:9', 3],
  ['9:16', 6],
  ['1:1', 14],
  ['4:3', 10],
  ['3:4', 17],
  ['5:4', 11],
]
const PATCHES = ['stripes', 'dots', 'rays', 'waves', 'hexagons', 'circles']
const names = RATIOS.map(([r]) => el($('#ratio'), '', '', r, 'span'))
const fit = (r) => {
  const [a, b] = r.split(':').map(Number)
  const w = Math.min(V ? 900 : 960, ((V ? 660 : 760) * a) / b)
  return [w, (w * b) / a]
}
const rat = $('#rat')
function ratios(t) {
  if (t < 16 || t >= 18) return
  const k = Math.min(5, Math.floor((t - 16) / 0.25))
  const at = 16 + k * 0.25
  const p = back(span(t, at, at + 0.2))
  const [w0, h0] = k ? fit(RATIOS[k - 1][0]) : [40, 24]
  const [w1, h1] = fit(RATIOS[k][0])
  const fill = inc(span(t, 17.65, 18))
  let w = mix(mix(w0, w1, p), W, fill)
  let h = mix(mix(h0, h1, p), H, fill)
  rat.width = Math.round(w)
  rat.height = Math.round(h)
  const cx = mix(V ? W / 2 : 1330, W / 2, fill)
  const cy = mix(V ? 935 : 500, H / 2, fill)
  rat.style.left = cx - w / 2 + 'px'
  rat.style.top = cy - h / 2 + 'px'
  const style = gradient(RATIOS[k][1], PATCHES[k], {
    padding: mix(9, 0, fill),
    patternCount: 26,
    patternOpacity: 45,
    barText: 'guagua.example',
  })
  paint(rat, fill > 0.6 ? CODE_BG[0] : style, fill > 0.6 ? null : SHOT.guagua)
  names.forEach((e, n) => {
    const y = n === k ? (1 - out(span(t, at, at + 0.2))) * 380 : n === k - 1 ? -out(span(t, at, at + 0.2)) * 380 : 900
    e.style.transform = `translateY(${y}px)`
  })
  $('#ratio').style.opacity = 1 - span(t, 17.6, 17.75)
  finder({ x: cx - w / 2 - 30, y: cy - h / 2 - 30, w: w + 60, h: h + 60 }, 70, 12, 22, '#fff', 1 - span(fill, 0, 0.5))
}

// ---------------- S6: code (18-22) ----------------
const code = $('#code')
const SOURCE = SE.SNIPPETS.typescript
const CODE_STYLE = { ...DEFAULTS.code, fill: 'solid', solid: NONE, barText: 'olas.ts', padding: V ? 5 : 15, radius: 72 }
/** Coloured lines of the first `n` characters. */
function typed(theme, n) {
  let left = n
  const text = SOURCE.slice(0, n)
  const tokens = SE.TOKENS.typescript[theme].slice(0, text.split('\n').length).map((line) => {
    const row = line.map((k) => {
      const part = k.text.slice(0, Math.max(0, left))
      left -= k.text.length
      return { ...k, text: part }
    })
    left--
    return row
  })
  return { text, tokens }
}
const finished = (k) =>
  picture('code' + k, () => {
    const c = canvasOf(W, H)
    const { text, tokens } = typed(CODE_THEMES[k], SOURCE.length)
    shadow(c, paint(c, CODE_STYLE, SE.codeContent(text, CODE_THEMES[k], true, tokens)))
    return c
  })
function coding(t) {
  if (t < 18 || t >= 22) return
  const c = code.getContext('2d')
  const k = themeAt(t)
  if (t < 19.8) {
    const n = Math.floor(SOURCE.length * span(t, 18.1, 19.7))
    const { text, tokens } = typed(CODE_THEMES[0], n)
    const l = paint(code, CODE_STYLE, SE.codeContent(text, CODE_THEMES[0], true, tokens))
    shadow(code, l)
    const m = SE.codeMetrics(text, true)
    const s = l.width / m.width
    c.fillStyle = '#61AFEF'
    c.fillRect(
      l.x + (m.textX + m.lines.at(-1).length * SE.CODE.char) * s + 3,
      l.y + l.bar + (SE.CODE.top + (m.lines.length - 1) * SE.CODE.line + 3) * s,
      4,
      16 * s,
    )
  } else {
    c.clearRect(0, 0, W, H)
    c.drawImage(finished(Math.max(0, k - 1)), 0, 0)
    if (k)
      wipe(c, out(span(t, themeTime(k), themeTime(k) + 0.25)), () => {
        c.clearRect(0, 0, W, H)
        c.drawImage(finished(k), 0, 0)
      })
  }
  const [y, s, rx, ry, rz] = keys(
    [
      [18, 700, 0.4, 70, 0, -20, lin],
      [18.45, -50, 0.93, 16, -20, 3, out],
      [19.8, -50, 0.98, 9, 12, -2, smooth],
      [21.7, -50, 1, 10, -13, 2, smooth],
      [22, -40, 0.2, 40, 80, 0, inc],
    ],
    t,
  )
  const kick = k ? Math.exp(-(t - themeTime(k)) / 0.08) * 0.03 : 0
  code.style.transform = `translateY(${y}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s + kick})`
}

// ---------------- S7: the extension (22-28) ----------------
const browser = $('#browser')
const fly = $('#fly')
for (const word of ['¿Y ', 'una ', 'web?']) {
  if (V && word === 'web?') el($('#ask'), '', '', '', 'br')
  el($('#ask'), '', '', word, 'span')
}
tl.fromTo(
  '#ask span',
  { opacity: 0, y: 200, rotate: 6 },
  { opacity: 1, y: 0, rotate: 0, duration: 0.4, ease: 'back.out(2)', stagger: 0.09 },
  22.02,
)
tl.to('#ask', { y: -520, opacity: 0, duration: 0.35, ease: 'power3.in' }, 22.72)
const WEB_SHOTS = V
  ? [
      [22.6, 720, 506, 0.45, 70, 0, -10, 1700, lin],
      [23.2, 720, 506, 0.7, 13, -16, 3, -170, out],
      [23.35, 720, 506, 0.71, 12, -14, 3, -170, smooth],
      [23.85, 1200, 230, 1.7, 12, -15, 2, -200, inout],
      [24.08, 1205, 225, 1.75, 11, -14, 2, -200, smooth],
      [24.42, 720, 540, 0.69, 5, 5, 0, -170, out],
      [24.75, 720, 540, 0.68, 4, 4, 0, -170, smooth],
      [25.3, 720, 540, 0.45, -75, 0, 14, 1600, inc],
    ]
  : [
      [22.6, 720, 506, 0.6, 70, 0, -10, 1300, lin],
      [23.2, 720, 506, 0.94, 15, -16, 2, -10, out],
      [23.35, 720, 506, 0.95, 14, -14, 2, -10, smooth],
      [23.85, 1190, 190, 2.1, 13, -15, 2, -130, inout],
      [24.08, 1195, 185, 2.15, 12, -14, 2, -130, smooth],
      [24.42, 720, 540, 0.86, 5, 5, 0, -10, out],
      [24.75, 720, 540, 0.85, 4, 4, 0, -10, smooth],
      [25.3, 720, 540, 0.6, -75, 0, 14, 1200, inc],
    ]
function extension(t) {
  if (t < 22 || t >= 25.6) return
  const pose = keys(WEB_SHOTS, t)
  browser.style.visibility = t < 22.6 ? 'hidden' : ''
  browser.style.transform = cameraOf(pose)
  const b = boxIn($('#ext'), browser)
  const press = Math.exp(-(((t - 24) / 0.07) ** 2))
  $('#ext').style.transform =
    `scale(${1 + 0.25 * smooth(span(t, 23.8, 23.95)) * (1 - span(t, 24.1, 24.3)) - 0.3 * press})`
  point(
    cursors[1],
    [
      [23.2, 500, 760, lin],
      [23.92, b.x + 20, b.y + 22, inout],
      [24.1, b.x + 20, b.y + 22, lin],
      [24.5, 1200, 1300, inc],
    ],
    [24],
    t,
    '#d8372f',
  )

  const page = $('#page')
  if (t >= 24.05 && t < 24.72)
    finder(
      mixRect(FULL, grow(rectOf(page), -26), back(span(t, 24.05, 24.4))),
      84,
      14,
      26,
      '#fff',
      1 - span(t, 24.6, 24.72),
    )

  // The page leaves the browser and lands in the window of the editor.
  const loose = t >= 24.55 && t < 25.5
  fly.style.visibility = loose ? 'visible' : 'hidden'
  page.style.opacity = loose ? 0.12 : 1
  if (!loose) return
  const from = keys(WEB_SHOTS, 24.55)
  from[1] -= 112
  const ap = appPose(t)
  const v = boxIn(view, app)
  const l = SE.layoutWindow(
    { width: v.w || 966, height: v.h || 543 },
    { padding: V ? 5 : 9, zoom: 100, radius: 64, bar: 'browser' },
    SHOT.tajinaste,
  )
  const k = l.width / 1440
  const to = [(ap[0] - v.x - l.x) / k, (ap[1] - v.y - l.y - l.bar) / k, ap[2] * k, ...ap.slice(3)]
  const p = inout(span(t, 24.6, 25.5))
  const now = from.map((a, n) => mix(a, to[n], p))
  const arc = Math.sin(Math.PI * p)
  now[2] *= 1 + arc * 0.25
  now[3] += arc * 34
  now[4] += arc * -48
  now[5] += arc * 16
  now[6] -= arc * 160
  fly.style.transform = cameraOf(now)
  fly.style.boxShadow = `0 ${60 * arc}px ${140 * arc}px rgb(0 0 0 / 0.5)`
}

// ---------------- S8: slams (28-30) ----------------
const slams = SLAMS.map(([text, , color]) => {
  const e = el($('#s8'), 'abs mid big slam')
  el(e, '', `color:${color}`, V ? text.replace(' ', '<br>') : text, 'span')
  return e
})
function slam(t) {
  if (t < 28 || t >= 30) return
  const k = Math.min(3, Math.floor((t - 28) * 2))
  const age = t - 28 - k / 2
  slams.forEach((e, n) => (e.style.visibility = n === k ? '' : 'hidden'))
  slams[k].style.transform =
    `scale(${1 + 0.9 * Math.exp(-age / 0.045) + age * 0.08}) rotate(${(k % 2 ? 1 : -1) * 6 * Math.exp(-age / 0.05)}deg)`
  const box = rectOf(slams[k].firstChild)
  finder(
    mixRect(FULL, { x: box.x - 70, y: box.y - 20, w: box.w + 140, h: box.h + 70 }, back(span(age, 0.03, 0.24))),
    84,
    16,
    28,
    SLAMS[k][2],
  )
}

// ---------------- S9: the wall (30-32) ----------------
const [COLS, ROWS] = V ? [7, 11] : [9, 7]
const [TW, TH, GAP] = [460, 345, 28]
const wall = $('#wall')
let tiles
function build() {
  const all = Object.keys(SHOT)
  tiles = Array.from({ length: COLS * ROWS }, (_, n) => {
    const col = n % COLS
    const row = Math.floor(n / COLS)
    const c = canvasOf(Math.round(TW * 1.3), Math.round(TH * 1.3))
    const pattern = PATS[(col * 3 + row * 5) % 13]
    const rest = {
      bar: ['browser', 'macos', 'windows'][(col + 2 * row) % 3],
      patternOpacity: 45,
      patternCount: 22,
      padding: 9 + 4 * rnd(),
    }
    const pastel = (col + row) % 3 === 0
    const style = pastel
      ? { ...solid('#fff', pattern, rest), solid: SWATCHES[(col * 2 + row) % 18] }
      : gradient((col * 5 + row * 7) % 18, pattern, rest)
    const kind = (col + row * 2) % 5
    const theme = CODE_THEMES[(col + row) % 6]
    const { text, tokens } = typed(theme, SOURCE.length)
    paint(c, style, kind === 4 ? SE.codeContent(text, theme, true, tokens) : SHOT[all[kind]])
    c.style.cssText = `width:${TW}px;height:${TH}px`
    wall.appendChild(c)
    return { c, col, row, x: col * (TW + GAP), y: row * (TH + GAP), wait: rnd() }
  })
}
function gallery(t) {
  if (t < 30 || t >= 32) return
  if (!tiles) build()
  const mx = ((COLS - 1) / 2) * (TW + GAP) + TW / 2
  const my = ((ROWS - 1) / 2) * (TH + GAP) + TH / 2
  wall.style.transform = cameraOf(
    keys(
      [
        [30, mx, my, 3.9, 0, 0, 0, 0, lin],
        [30.7, mx, my, 0.86, 38, -14, 16, 0, out],
        [31.5, mx, my, 0.74, 28, 10, 6, 0, smooth],
        [32, mx, my, 0.9, 0, 0, 0, TILE.y + 130 - H / 2, inout],
      ],
      t,
    ),
  )
  for (const { c, col, x, y, wait } of tiles) {
    const drift = (col % 2 ? 1 : -1) * 150 * smooth(span(t, 30.2, 31.6))
    const p = inc(span(t, 31.4 + wait * 0.15, 31.85 + wait * 0.14))
    c.style.transform = `translate3d(${mix(x, mx - TW / 2, p)}px, ${mix(y + drift, my - TH / 2, p)}px, ${Math.sin(Math.PI * p) * 300 * (wait - 0.3)}px) rotate(${p * (wait - 0.5) * 200}deg) scale(${1 - p * 0.98})`
  }
}

// ---------------- S10: logo (32-37) ----------------
const TILE = { x: W / 2 - 130, y: V ? 320 : 150, w: 260, h: 260 }
function logo(t) {
  if (t < 31.4) return
  // same strokes as favicon.svg
  const pulse = t > 32.3 ? 5 * Math.exp(-((t - 32) % 1) / 0.12) : 0
  const p = inout(span(t, 31.5, 32.12))
  const box = mixRect(FULL, grow(TILE, -75 + pulse), p)
  finder(box, mix(90, 24.4, p), mix(14, 15.2, p), mix(26, 12.2, p), '#fff', span(t, 31.4, 31.5))
  $('#tile').style.transform = `scale(${t < 32 ? 0 : 1 + 0.35 * Math.exp(-(t - 32) / 0.1) * Math.cos((t - 32) * 26)})`
}
for (const ch of 'Screenshot Editor') el($('#logo'), '', '', ch, V && ch === ' ' ? 'br' : 'span')
tl.fromTo(
  '#logo span',
  { opacity: 0, y: 190, rotate: 14, scale: 0.6 },
  { opacity: 1, y: 0, rotate: 0, scale: 1, duration: 0.5, ease: 'back.out(1.9)', stagger: 0.025 },
  32.2,
)
tl.fromTo('#sub', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out' }, 32.95)
tl.fromTo(
  '#url',
  { opacity: 0, y: 70, scale: 0.8 },
  { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(2)' },
  33.25,
)
tl.fromTo('#store', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out' }, 33.75)
tl.to('#fade', { opacity: 1, duration: 0.6, ease: 'power1.in' }, DUR - 0.65)

// ---------------- captions ----------------
for (const [a, b, text] of [
  [8.3, 9.6, 'Todo a la vista.'],
  [9.65, 11.9, 'Cada cambio, al momento.'],
  [16.1, 17.6, 'Seis proporciones.'],
  [18.3, 19.85, 'El código, también.'],
  [20, 21.8, `${Object.keys(LANGS).length} lenguajes y ${Object.keys(THEMES).length} temas.`],
  [22.9, 24.45, 'Un clic en la extensión…'],
  [24.65, 25.97, '…y al editor.'],
  [26.05, 27.95, 'O escribe la URL.'],
  [30.3, 31.5, 'PNG, JPG o WEBP.'],
]) {
  const dots = ['#EC6A5E', '#F4BF4F', '#61C554'].map((c) => `<i style="background:${c}"></i>`).join('')
  const e = el($('#caps'), 'abs mid cap big', 'opacity:0', `<div>${dots}<b>${text}</b></div>`)
  tl.fromTo(
    e,
    { opacity: 0, y: 130, scale: 0.8 },
    { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(1.8)', immediateRender: false },
    a,
  )
  tl.to(e, { opacity: 0, y: 60, duration: 0.14, ease: 'power2.in' }, b - 0.14)
}

// ---------------- hits over everything ----------------
const FLASHES = [
  [8, 0.7],
  [25.5, 0.5],
  [32, 0.8],
]
const SHAKES = [
  [0.24, 0.25, 12],
  [4.02, 0.3, 14],
  [8, 0.4, 20],
  [12, 0.25, 16],
  [16, 0.2, 14],
  [24, 0.15, 12],
  [25.5, 0.3, 18],
  [27.5, 0.25, 14],
  [28, 0.18, 20],
  [28.5, 0.18, 20],
  [29, 0.18, 20],
  [29.5, 0.18, 20],
  [32, 0.45, 24],
]
const NOISE = Array.from({ length: 2048 }, () => rnd() * 2 - 1)
function hits(t) {
  $('#flash').style.opacity = Math.max(0, ...FLASHES.map(([a, o]) => (t < a ? 0 : o * (1 - span(t, a, a + 0.35)) ** 2)))
  let x = 0
  let y = 0
  for (const [a, d, g] of SHAKES)
    if (t >= a && t < a + d) {
      const n = Math.floor(t * 30) * 2
      const k = g * (1 - (t - a) / d)
      x += NOISE[n % 2048] * k
      y += NOISE[(n + 1) % 2048] * k
    }
  // a little bigger, so that no edge shows while it shakes
  $('#cam').style.transform = x || y ? `translate(${x}px, ${y}px) scale(1.03)` : ''
}

function draw(t) {
  if (!$$('#load img').every((i) => i.complete && i.naturalWidth) || document.fonts.status !== 'loaded') return
  over.clearRect(0, 0, W, H)
  hits(t)
  if (t >= 7.8) background(t)
  if (t < 4) {
    cold(t)
    coldFinder(t)
  }
  stack(t)
  editor(t)
  patterns(t)
  ratios(t)
  coding(t)
  extension(t)
  slam(t)
  gallery(t)
  logo(t)
  shutter(t)
}
const clock = {
  v: 0,
  get t() {
    return this.v
  },
  set t(v) {
    this.v = v
    draw(v)
  },
}
tl.fromTo(clock, { t: 0 }, { t: DUR, duration: DUR, ease: 'none' }, 0)

window.__timelines = window.__timelines || {}
window.__timelines['main'] = tl
tl.seek(0)
// the first frame may come before the pictures and the fonts
addEventListener('load', () => document.fonts.ready.then(() => draw(clock.v)))
