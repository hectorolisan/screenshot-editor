// Synth soundtrack of the trailer: 120 BPM, A major, 37 s, with the shutter, the keys and the clicks of what is on
// screen. The instruments come from the trailer of rust-dj-deck. Run: node scripts/soundtrack.mjs
import { writeFileSync } from 'node:fs'

const SR = 44100,
  DUR = 37,
  N = SR * DUR,
  BEAT = 0.5,
  TAU = Math.PI * 2

// Seeded noise, so every render is the same.
let seed = 4099
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1

const bus = () => ({ l: new Float32Array(N), r: new Float32Array(N), send: new Float32Array(N) })
const drums = bus(),
  bass = bus(),
  melody = bus(),
  fx = bus()
const mtof = (m) => 440 * 2 ** ((m - 69) / 12)
const at = (t) => Math.round(t * SR)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

function put(b, i, l, r = l, send = 0) {
  if (i < 0 || i >= N) return
  b.l[i] += l
  b.r[i] += r
  b.send[i] += (l + r) * 0.5 * send
}

// RBJ biquad whose cutoff may move on every sample.
function biquad() {
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0
  return (x, type, f, q = 0.707) => {
    const w = (TAU * Math.min(f, SR * 0.45)) / SR,
      c = Math.cos(w),
      a = Math.sin(w) / (2 * q)
    const [b0, b1, b2] =
      type === 'lp'
        ? [(1 - c) / 2, 1 - c, (1 - c) / 2]
        : type === 'hp'
          ? [(1 + c) / 2, -1 - c, (1 + c) / 2]
          : [a, 0, -a]
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a)
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5))

// ---------- drums ----------
function kick(t, g = 1) {
  for (let i = 0, ph = 0, s = at(t); i < SR * 0.42; i++) {
    const x = i / SR
    ph += (TAU * (47 + 150 * Math.exp(-x / 0.03))) / SR
    const v = Math.sin(ph) * Math.exp(-x / 0.19) + (i < 90 ? rnd() * 0.5 * (1 - i / 90) : 0)
    put(drums, s + i, Math.tanh(v * 1.8) * 0.85 * g)
  }
}
function clap(t, g = 1) {
  const f = biquad()
  for (let i = 0, s = at(t); i < SR * 0.3; i++) {
    const x = i / SR
    const v =
      f(rnd(), 'bp', 1500, 1.1) * (x < 0.03 ? Math.exp(-((x % 0.01) / 0.003)) : Math.exp(-(x - 0.03) / 0.08)) * 1.3 * g
    put(drums, s + i, v * 0.9, v, 0.3)
  }
}
function hat(t, open, g = 1) {
  const f = biquad(),
    d = open ? 0.12 : 0.03
  for (let i = 0, s = at(t); i < SR * d * 4; i++) {
    const v = f(rnd(), 'hp', 8500) * Math.exp(-i / SR / d) * 0.34 * g
    put(drums, s + i, v, v * (open ? 0.8 : 0.6))
  }
}
function roll(t0, t1, g = 1) {
  for (let k = 0; k < 16; k++) clap(t0 + (t1 - t0) * (1 - (1 - k / 16) ** 1.6), (0.2 + (0.7 * k) / 16) * g)
}

// ---------- tonal ----------
const CHORDS = [
  [50, 54, 57, 61],
  [52, 56, 59, 62],
  [49, 52, 56, 59],
  [54, 57, 61, 64],
] // Dmaj7 E7 C#m7 F#m7
const ROOTS = [38, 40, 37, 42]
const bar = (t) => Math.floor(t / 2 + 1e-6) % 4

function bassline(t0, t1) {
  const steps = [2, 3, 6, 8, 11, 14] // sixteenths of a bar, never on top of the kick's body
  for (let b = t0; b < t1; b += 2)
    for (const [n, st] of steps.entries()) {
      const f = biquad(),
        t = b + (st * BEAT) / 4,
        note = mtof(ROOTS[bar(b)] - 12 + (n % 3 === 2 ? 12 : 0))
      for (let i = 0, ph = 0, s = at(t); i < SR * 0.26; i++) {
        const x = i / SR
        ph += note / SR
        const v =
          f(saw(ph) * 0.7 + Math.sin(TAU * ph) * 0.9, 'lp', 160 + 1700 * Math.exp(-x / 0.05), 2) *
          Math.min(1, i / 80) *
          Math.exp(-x / 0.16) *
          0.55
        put(bass, s + i, v)
      }
    }
}
function stab(t, g = 1, long = 0.13, notes = CHORDS[bar(t)]) {
  const f = biquad()
  for (let i = 0, s = at(t); i < SR * long * 5; i++) {
    const x = i / SR
    let v = 0
    for (const m of notes) v += saw(mtof(m + 12) * x) + saw(mtof(m + 12.09) * x) + Math.sin(TAU * mtof(m + 24) * x)
    v = f(v, 'lp', 700 + 5200 * Math.exp(-x / 0.06), 1.2) * Math.min(1, i / 40) * Math.exp(-x / long) * 0.075 * g
    put(melody, s + i, v, v * 0.92, 0.6)
  }
}
function pluck(t, m, g = 1, pan = 0) {
  const f = biquad()
  for (let i = 0, ph = 0, s = at(t); i < SR * 0.3; i++) {
    const x = i / SR
    ph += mtof(m) / SR
    const v =
      f((ph % 1 < 0.4 ? 1 : -1) * 0.5 + saw(ph * 1.004) * 0.6, 'lp', 700 + 5000 * Math.exp(-x / 0.05), 1.4) *
      Math.exp(-x / 0.1) *
      0.15 *
      g
    for (const [d, e] of [
      [0, 1],
      [0.375, 0.4],
      [0.75, 0.18],
    ])
      put(melody, s + i + at(d), v * e * (1 - pan), v * e * (1 + pan), 0.45)
  }
}
const RIFF = [
  [0, 2],
  [3, 3],
  [6, 1],
  [7, 2],
  [10, 3],
  [12, 0],
  [14, 2],
]
function chords(t0, t1, g = 1) {
  for (let b = t0; b < t1; b += 2) {
    for (const st of [2, 5, 10, 13]) stab(b + (st * BEAT) / 4, g)
    for (const [st, n] of RIFF) pluck(b + (st * BEAT) / 4, CHORDS[bar(b)][n] + 24, g, st % 4 ? 0.35 : -0.35)
  }
}
function pad(t0, t1, notes, g = 1, top = 1500) {
  const fl = biquad(),
    fr = biquad(),
    ph = new Float64Array(8)
  for (let i = 0, len = at(t1 - t0), s = at(t0); i < len; i++) {
    let l = 0,
      r = 0
    notes.forEach((m, k) => {
      l += saw((ph[k] += mtof(m - 0.07) / SR))
      r += saw((ph[k + 4] += mtof(m + 0.07) / SR))
    })
    const e = Math.min(1, i / (SR * 0.02), (len - i) / (SR * 1.5)) * 0.07 * g
    put(melody, s + i, fl(l, 'lp', top) * e, fr(r, 'lp', top) * e, 0.7)
  }
}

// ---------- effects of the film ----------
function impact(t, g = 1) {
  const f = biquad(),
    h = biquad()
  for (let i = 0, ph = 0, s = at(t); i < SR * 2.4; i++) {
    const x = i / SR
    ph += (TAU * (33 + 70 * Math.exp(-x / 0.08))) / SR
    const body = f(rnd(), 'lp', 200 + 3200 * Math.exp(-x / 0.06)) * Math.exp(-x / 0.22)
    const crash = h(rnd(), 'hp', 5200) * Math.exp(-x / 0.8) * 0.3
    const v = (Math.tanh(Math.sin(ph) * Math.exp(-x / 0.8) * 1.8) * 0.8 + body * 1.1 + crash) * g
    put(fx, s + i, v, v, 0.25)
  }
}
function riser(t0, t1, g = 1) {
  const f = biquad()
  for (let i = 0, ph = 0, len = at(t1 - t0), s = at(t0); i < len; i++) {
    const p = i / len
    ph += (180 + 1700 * p * p) / SR
    const v = (f(rnd(), 'bp', 300 + 7000 * p * p, 2.2) * 1.3 + Math.sin(TAU * ph) * 0.1) * p * p * g
    put(fx, s + i, v * (1 - 0.3 * p), v, 0.3)
  }
}
function whoosh(t, g = 1, d = 0.45) {
  const f = biquad()
  for (let i = 0, len = at(d), s = at(t - d * 0.6); i < len; i++) {
    const p = i / len,
      e = Math.sin(Math.PI * p)
    const v = f(rnd(), 'bp', 400 + 5000 * e, 1.8) * e * e * 0.8 * g
    put(fx, s + i, v * (1 - p), v * p)
  }
}
function tick(t, g = 1, freq = 3000) {
  const f = biquad()
  for (let i = 0, s = at(t); i < SR * 0.02; i++)
    put(fx, s + i, f(rnd(), 'hp', freq) * Math.exp(-i / SR / 0.004) * 0.5 * g)
}
function pop(t, g = 1, base = 300) {
  for (let i = 0, ph = 0, s = at(t); i < SR * 0.15; i++) {
    const x = i / SR
    ph += (TAU * (base + 900 * Math.exp(-x / 0.02))) / SR
    put(fx, s + i, Math.sin(ph) * Math.exp(-x / 0.05) * 0.45 * g, undefined, 0.2)
  }
}
function ding(t, g = 1) {
  for (let i = 0, s = at(t); i < SR; i++) {
    const x = i / SR
    const v =
      (Math.sin(TAU * 1396.9 * x) + 0.6 * Math.sin(TAU * 2093 * x) + 0.3 * Math.sin(TAU * 2793.8 * x)) *
      Math.exp(-x / 0.3) *
      0.15 *
      g
    put(fx, s + i, v, v, 0.6)
  }
}
/** Two metal clicks and the curtain between them. */
function shutter(t, g = 1) {
  for (const [d, k] of [
    [-0.05, 0.7],
    [0.03, 1],
  ]) {
    const f = biquad(),
      h = biquad()
    for (let i = 0, s = at(t + d); i < SR * 0.09; i++) {
      const x = i / SR
      const v =
        (f(rnd(), 'bp', 2600, 1.4) * Math.exp(-x / 0.012) * 1.6 + h(rnd(), 'bp', 900, 2) * Math.exp(-x / 0.025)) * k * g
      put(fx, s + i, v, v * 0.85, 0.35)
    }
  }
}
/** The beep of a camera that found the focus. */
function beep(t, g = 1) {
  for (let i = 0, s = at(t); i < SR * 0.07; i++) {
    const x = i / SR
    put(fx, s + i, Math.sin(TAU * 2637 * x) * Math.min(1, x / 0.003, (0.07 - x) / 0.01) * 0.16 * g, undefined, 0.4)
  }
}
/** A slider that moves from one pitch to another. */
function zip(t0, t1, from, to, g = 1) {
  for (let i = 0, ph = 0, len = at(t1 - t0), s = at(t0); i < len; i++) {
    const p = i / len
    ph += (TAU * from * (to / from) ** p) / SR
    put(fx, s + i, Math.sin(ph) * Math.sin(Math.PI * p) * 0.13 * g, undefined, 0.3)
  }
}
const typing = (t0, t1, n, g = 0.8) => {
  for (let k = 0; k < n; k++) tick(t0 + ((t1 - t0) * k) / n, g * (0.7 + 0.3 * Math.abs(rnd())), 2400 + 900 * rnd())
}
const click = (t) => {
  tick(t, 1.6, 1200)
  pop(t, 0.5, 420)
}

// ---------- arrangement: the times are the ones of trailer.js ----------
const rests = [
  [5, 7.95],
  [18, 19.95],
  [23.5, 23.95],
  [31.5, 40],
]
const plays = (t) => !rests.some(([x, y]) => t >= x && t < y)
for (let t = 4; t < 32; t += BEAT) if (plays(t)) kick(t)
for (let t = 4.5; t < 31.5; t += 2 * BEAT) if (plays(t) || t > 18) clap(t, 0.75)
for (let t = 4; t < 31.5; t += BEAT / 2)
  if (t < 5 || t >= 8) hat(t, Math.round(t * 4) % 2 === 1, Math.round(t * 4) % 2 ? 0.75 : 0.45)
bassline(4, 32)
chords(4, 32)

pop(0.24, 1, 120)
impact(0.24, 0.18)
typing(0.5, 1.65, 21)
whoosh(2.2, 0.7)
beep(2.5)
beep(2.62)
beep(3.5, 1.2)
riser(2.6, 3.95, 0.45)
shutter(4, 1.3)
impact(4.05, 0.9)
whoosh(5.25, 1, 0.7)
for (let k = 0; k < 5; k++) {
  pop(5.5 + k * 0.25, 0.8, 260 + k * 90)
  pluck(5.5 + k * 0.25, [69, 73, 76, 81, 85][k], 1.6)
}
whoosh(7.2, 1, 0.6)
riser(6.4, 8, 0.8)
roll(7, 7.95, 0.6)
impact(8, 1)
whoosh(9.45, 0.5)
zip(9.5, 9.75, 700, 260)
zip(9.75, 10, 260, 480)
zip(10.1, 10.3, 600, 240)
zip(10.3, 10.5, 240, 900)
for (const t of [10.65, 10.85, 11, 11.25, 11.5, 11.75]) click(t)
impact(12, 0.6)
const SCALE = [69, 71, 73, 76, 78, 81, 83, 85, 88, 90, 93, 95, 97]
SCALE.forEach((m, k) => {
  pluck(12 + k * 0.25, m, 2.2, k % 2 ? 0.4 : -0.4)
  whoosh(12 + k * 0.25, 0.25, 0.16)
})
stab(15.5, 2, 0.25)
impact(15.5, 0.4)
for (let k = 0; k < 6; k++) {
  whoosh(16 + k * 0.25, 0.5, 0.2)
  beep(16.15 + k * 0.25, 0.5)
}
whoosh(17.9, 1, 0.5)
typing(18.1, 19.7, 44, 0.9)
roll(19.5, 19.95, 0.5)
impact(20, 0.5)
for (let k = 0; k < 5; k++) whoosh(20.05 + k * 0.25, 0.6, 0.25)
whoosh(21.95, 0.9)
whoosh(22.8, 0.9, 0.6)
whoosh(23.7, 0.6)
click(24)
beep(24.3)
beep(24.4)
shutter(24.5, 1.3)
whoosh(25.2, 1.2, 0.9)
impact(25.5, 0.7)
whoosh(26.25, 0.5)
typing(26.3, 26.8, 12, 1)
click(27)
beep(27.3)
beep(27.4)
shutter(27.5, 1.3)
ding(27.55, 0.9)
for (const t of [28, 28.5, 29, 29.5]) {
  stab(t, 1.6, 0.18)
  whoosh(t, 0.5, 0.25)
  impact(t, 0.35)
  shutter(t + 0.2, 0.4)
}
impact(30, 0.8)
whoosh(30.3, 1, 0.8)
riser(30.5, 32, 0.9)
roll(31, 31.95, 0.7)
impact(32, 1.2)
const END = [50, 57, 61, 66] // the last chord rests on the fourth
pad(32, 36.9, END, 1.5, 2200)
stab(32, 2, 0.3, END)
for (const [k, m] of [73, 76, 81, 85, 88, 85, 81, 76, 73].entries())
  pluck(32.25 + k * 0.25, m, 1.2 - k * 0.09, k % 2 ? 0.5 : -0.5)
ding(33.25, 0.6)

// ---------- mix ----------
function reverb(input) {
  const run = (shift) => {
    const out = new Float32Array(N)
    for (const len of [1557, 1617, 1491, 1422, 1277, 1356].map((x) => x + shift)) {
      const buf = new Float32Array(len)
      for (let i = 0, p = 0, lp = 0; i < N; i++, p = (p + 1) % len) {
        const y = buf[p]
        lp = y * 0.7 + lp * 0.3
        buf[p] = input[i] + lp * 0.84
        out[i] += y * 0.07
      }
    }
    for (const len of [225 + shift, 556 + shift]) {
      const buf = new Float32Array(len)
      for (let i = 0, p = 0; i < N; i++, p = (p + 1) % len) {
        const b = buf[p],
          y = b - out[i]
        buf[p] = out[i] + b * 0.5
        out[i] = y
      }
    }
    return out
  }
  return [run(0), run(23)]
}

const duck = new Float32Array(N).fill(1)
for (let t = 4; t < 31.5; t += BEAT)
  if (plays(t)) for (let i = 0, s = at(t); i < SR * BEAT; i++) duck[s + i] = 1 - 0.7 * Math.exp(-i / SR / 0.08)
// What is left of the tonal parts at each moment: silence at the start, out of the way of the shutter and the end.
const level = (t) => (t < 4 || (t >= 23.5 && t < 24) || (t >= 24.45 && t < 24.6) ? 0 : t >= 27.45 && t < 27.6 ? 0.2 : 1)
const send = new Float32Array(N),
  dry = [new Float32Array(N), new Float32Array(N)]
for (const b of [drums, bass, melody])
  for (let i = 0; i < N; i++) {
    const t = i / SR,
      g = b === drums ? 1 : duck[i] * level(t)
    dry[0][i] += b.l[i] * g
    dry[1][i] += b.r[i] * g
    send[i] += b.send[i] * g
  }
for (let i = 0; i < N; i++) send[i] += fx.send[i]
const verb = reverb(send)

const out = [0, 1].map((c) => {
  const f = biquad(),
    g = biquad(),
    v = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const t = i / SR
    let x = dry[c][i]
    // under water while the layers float, and at the end of the wall
    if (t >= 5 && t < 8) x = f(x, 'lp', 320 * 45 ** (((t - 5) / 3) ** 2.2), 1.1) * 1.25
    if (t >= 30.5 && t < 32) x = g(x, 'hp', 30 * 60 ** ((t - 30.5) / 1.5), 0.9)
    v[i] = Math.tanh((x + (c ? fx.r : fx.l)[i] * 0.9 + verb[c][i]) * 0.62) * clamp((DUR - t) / 0.6)
  }
  return v
})
const peak = out.reduce((a, ch) => ch.reduce((b, x) => Math.max(b, Math.abs(x)), a), 0)
const data = Buffer.alloc(44 + N * 4)
data.write('RIFF', 0)
data.writeUInt32LE(36 + N * 4, 4)
data.write('WAVEfmt ', 8)
data.writeUInt32LE(16, 16)
data.writeUInt16LE(1, 20)
data.writeUInt16LE(2, 22)
data.writeUInt32LE(SR, 24)
data.writeUInt32LE(SR * 4, 28)
data.writeUInt16LE(4, 32)
data.writeUInt16LE(16, 34)
data.write('data', 36)
data.writeUInt32LE(N * 4, 40)
for (let i = 0; i < N; i++)
  for (const c of [0, 1]) data.writeInt16LE(Math.round((out[c][i] / peak) * 0.84 * 32767), 44 + i * 4 + c * 2)
writeFileSync(new URL('../assets/soundtrack.wav', import.meta.url), data)
console.log('soundtrack.wav,', DUR, 's, peak', peak.toFixed(2))
