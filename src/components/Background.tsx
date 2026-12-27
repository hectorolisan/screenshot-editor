import { Ban, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { RgbaColorPicker } from 'react-colorful'
import { parseHex, sameColor, toCss, toHex, type Rgba } from '../lib/color'
import { setStyle, useStyle } from '../lib/store'
import { GRADIENTS, SWATCHES, type Pattern } from '../lib/style'
import { StyleSlider } from './Frame'
import { PopoverSelect, Section, Segmented, Tile } from './ui'

type Target = 'solid' | 'from' | 'to'

export function Background({ className = '' }: { className?: string }) {
  const fill = useStyle('fill')
  const [stop, setStop] = useState<'from' | 'to'>('from')
  const target: Target = fill === 'solid' ? 'solid' : stop
  return (
    <Section
      title="Fondo"
      className={`min-h-0 md:flex-1 ${className}`}
      aside={
        <Segmented
          label="Tipo de fondo"
          options={[
            ['solid', 'Sólido'],
            ['gradient', 'Gradiente'],
          ]}
          value={fill}
          onChange={(id) => setStyle({ fill: id })}
          className="w-[180px]"
        />
      }
    >
      {fill === 'solid' ? <Swatches /> : <Gradients stop={stop} onStop={setStop} />}
      <Picker target={target} />
    </Section>
  )
}

function Swatches() {
  const solid = useStyle('solid')
  return (
    <div className="grid grid-cols-9 gap-1.5" role="group" aria-label="Colores">
      {SWATCHES.map((color) => (
        <button
          key={toHex(color)}
          type="button"
          aria-label={toHex(color)}
          aria-pressed={sameColor(color, solid)}
          onClick={() => setStyle({ solid: color })}
          style={{ background: toCss(color) }}
          className="aspect-square w-full max-w-8 justify-self-center rounded-full border border-black/10 ring-primary outline-primary focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-2 aria-pressed:border-card aria-pressed:ring-2 max-lg:max-w-6.5 max-md:max-w-8 dark:border-white/15 dark:aria-pressed:border-card"
        />
      ))}
    </div>
  )
}

const css = (from: Rgba, to: Rgba, angle: number) => `linear-gradient(${angle}deg, ${toCss(from)}, ${toCss(to)})`

function Gradients({ stop, onStop }: { stop: 'from' | 'to'; onStop: (stop: 'from' | 'to') => void }) {
  const from = useStyle('from')
  const to = useStyle('to')
  const kind = useStyle('gradient')
  const angle = useStyle('angle')
  return (
    <>
      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Gradientes">
        {GRADIENTS.map((g, i) => (
          <button
            key={toHex(g.from) + toHex(g.to)}
            type="button"
            aria-label={`Gradiente de ${toHex(g.from)} a ${toHex(g.to)}`}
            aria-pressed={sameColor(g.from, from) && sameColor(g.to, to)}
            onClick={() => setStyle(g)}
            style={{ background: css(g.from, g.to, 140) }}
            className={`h-6.5 rounded-md border-card ring-primary outline-primary focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-[3px] aria-pressed:bg-origin-border aria-pressed:ring-2 max-md:h-8 ${i >= 12 ? 'max-md:hidden compact:hidden' : ''}`}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <Segmented
          label="Tipo de gradiente"
          options={[
            ['linear', 'Lineal'],
            ['radial', 'Radial'],
          ]}
          value={kind}
          onChange={(id) => setStyle({ gradient: id })}
          className="flex-1"
        />
        <label className="flex w-[84px] items-center justify-center gap-1 rounded-lg bg-muted text-xs outline-primary focus-within:outline-2">
          <RotateCw className="size-3 text-muted-foreground" aria-hidden />
          <NumberInput
            label="Ángulo en grados"
            value={angle}
            max={360}
            disabled={kind === 'radial'}
            onChange={(v) => setStyle({ angle: v })}
            className="w-7 bg-transparent text-right!"
          />
          °
        </label>
      </div>
      <div className="relative h-5 shrink-0 rounded-full" style={{ background: css(from, to, 90) }}>
        {(['from', 'to'] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === stop}
            aria-label={id === 'from' ? 'Editar color inicial' : 'Editar color final'}
            title={id === 'from' ? 'Color inicial' : 'Color final'}
            onClick={() => onStop(id)}
            style={{ background: toCss(id === 'from' ? from : to) }}
            className={`absolute top-1/2 size-4 -translate-y-1/2 rounded-full border-2 border-white shadow outline-primary focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:size-5 aria-pressed:border-[3px] ${id === 'from' ? 'left-0.5' : 'right-0.5'}`}
          />
        ))}
      </div>
    </>
  )
}

function Picker({ target }: { target: Target }) {
  const color = useStyle(target)
  const change = (next: Rgba) => setStyle({ [target]: next })
  return (
    <>
      <div className="picker min-h-[106px] max-md:h-40 md:flex-1">
        <RgbaColorPicker key={target} color={color} onChange={change} />
      </div>
      <div className="flex gap-1.5 text-center text-[11px] text-muted-foreground">
        <label className="flex-[1.7]">
          <HexInput color={color} onChange={change} />
          Hex
        </label>
        {(['r', 'g', 'b'] as const).map((channel) => (
          <label key={channel} className="flex-1 uppercase">
            <NumberInput
              label={channel}
              value={color[channel]}
              max={255}
              onChange={(v) => change({ ...color, [channel]: v })}
              className={inputClass}
            />
            {channel}
          </label>
        ))}
        <label className="flex-1">
          <NumberInput
            label="Opacidad en porcentaje"
            value={Math.round(color.a * 100)}
            max={100}
            onChange={(v) => change({ ...color, a: v / 100 })}
            className={inputClass}
          />
          A
        </label>
      </div>
    </>
  )
}

const inputClass =
  'mb-0.5 block h-(--ctl) w-full rounded-lg bg-muted text-xs text-foreground outline-primary focus:outline-2'

function HexInput({ color, onChange }: { color: Rgba; onChange: (color: Rgba) => void }) {
  // draft keeps half-typed values; null shows the live colour
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      value={draft ?? toHex(color)}
      maxLength={7}
      spellCheck={false}
      aria-invalid={draft !== null && !parseHex(draft)}
      onChange={(e) => {
        setDraft(e.target.value)
        const next = parseHex(e.target.value)
        if (next) onChange({ ...next, a: color.a })
      }}
      onBlur={() => setDraft(null)}
      className={`${inputClass} text-center font-semibold uppercase`}
    />
  )
}

type NumberInputProps = {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
  className: string
}

function NumberInput({ label, value, max, onChange, disabled, className }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      value={draft ?? value}
      maxLength={3}
      disabled={disabled}
      onChange={(e) => {
        const text = e.target.value.replace(/\D/g, '')
        setDraft(text)
        if (text) onChange(Math.min(max, Number(text)))
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        const step = { ArrowUp: 1, ArrowDown: -1 }[e.key]
        if (!step) return
        e.preventDefault()
        setDraft(null)
        onChange(Math.min(max, Math.max(0, value + step)))
      }}
      className={`${className} text-center font-semibold tabular-nums outline-none disabled:opacity-40`}
    />
  )
}

// thumbnails on a 48 x 28 box; dash turns plain rows into dots
const PATTERNS: Record<Pattern, { label: string; path?: string; dash?: string; width?: number; solid?: boolean }> = {
  none: { label: 'Ninguno' },
  dots: { label: 'Puntos', path: 'M3 5h44M3 11h44M3 17h44M3 23h44', dash: '0 6', width: 2.4 },
  grid: { label: 'Cuadrícula', path: 'M0 7h48M0 14h48M0 21h48M8 0v28M16 0v28M24 0v28M32 0v28M40 0v28' },
  stripes: { label: 'Rayas', path: 'M9 3v22M15 3v22M21 3v22M27 3v22M33 3v22M39 3v22' },
  diagonals: { label: 'Diagonales', path: 'M2 24l20-20M10 24l20-20M18 24l20-20M26 24l20-20' },
  waves: {
    label: 'Ondas',
    path: 'M0 7q4-6 8 0t8 0 8 0 8 0 8 0 8 0M0 14q4-6 8 0t8 0 8 0 8 0 8 0 8 0M0 21q4-6 8 0t8 0 8 0 8 0 8 0 8 0',
  },
  zigzag: {
    label: 'Zigzag',
    path: 'M0 9l6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5M0 17l6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5M0 25l6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5',
  },
  circles: {
    label: 'Círculos',
    path: 'M22 14a2 2 0 1 0 4 0 2 2 0 1 0-4 0M18 14a6 6 0 1 0 12 0 6 6 0 1 0-12 0M13 14a11 11 0 1 0 22 0 11 11 0 1 0-22 0',
  },
  rays: {
    label: 'Rayos',
    path: 'M24 2v24M12 14h24M15.5 5.5l17 17M32.5 5.5l-17 17M19.4 2.9l9.2 22.2M12.9 9.4l22.2 9.2M28.6 2.9l-9.2 22.2M12.9 18.6l22.2-9.2',
  },
  crosses: {
    label: 'Cruces',
    path: 'M5 8h6M8 5v6M17 8h6M20 5v6M29 8h6M32 5v6M41 8h6M44 5v6M11 20h6M14 17v6M23 20h6M26 17v6M35 20h6M38 17v6',
  },
  checks: {
    label: 'Cuadros',
    path: 'M6 2h6v6H6zM18 2h6v6h-6zM30 2h6v6h-6zM12 8h6v6h-6zM24 8h6v6h-6zM36 8h6v6h-6zM6 14h6v6H6zM18 14h6v6h-6zM30 14h6v6h-6zM12 20h6v6h-6zM24 20h6v6h-6zM36 20h6v6h-6z',
    solid: true,
  },
  triangles: {
    label: 'Triángulos',
    path: 'M8 4l4 7H4zM20 4l4 7h-8zM32 4l4 7h-8zM44 4l4 7h-8zM14 17l4 7h-8zM26 17l4 7h-8zM38 17l4 7h-8z',
    solid: true,
  },
  hexagons: {
    label: 'Hexágonos',
    path: 'M12 3l6 3.5v7L12 17l-6-3.5v-7zM24 3l6 3.5v7L24 17l-6-3.5v-7zM36 3l6 3.5v7L36 17l-6-3.5v-7zM12 17v7M24 17v7M36 17v7',
  },
  noise: {
    label: 'Ruido',
    path: 'M26 2h4v4h-4zM2 6h4v4h-4zM10 6h4v4h-4zM22 6h4v4h-4zM26 6h4v4h-4zM30 6h4v4h-4zM42 6h4v4h-4zM6 10h4v4h-4zM14 10h4v4h-4zM18 10h4v4h-4zM26 10h4v4h-4zM30 10h4v4h-4zM42 10h4v4h-4zM14 14h4v4h-4zM34 14h4v4h-4zM38 14h4v4h-4zM42 14h4v4h-4zM2 18h4v4h-4zM6 18h4v4h-4zM10 18h4v4h-4zM18 18h4v4h-4zM26 18h4v4h-4zM30 18h4v4h-4zM42 18h4v4h-4zM10 22h4v4h-4zM18 22h4v4h-4zM30 22h4v4h-4zM38 22h4v4h-4z',
    solid: true,
  },
}

function PatternThumb({ id, className }: { id: Pattern; className: string }) {
  const { path, dash, width = 1.2, solid } = PATTERNS[id]
  if (!path) return <Ban className="size-4 shrink-0" aria-hidden />
  return (
    <svg viewBox="0 0 48 28" className={`shrink-0 ${className}`} aria-hidden>
      <path
        d={path}
        fill={solid ? 'currentColor' : 'none'}
        stroke={solid ? 'none' : 'currentColor'}
        strokeWidth={width}
        strokeDasharray={dash}
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Patterns({ className = '' }: { className?: string }) {
  const pattern = useStyle('pattern')
  const { label } = PATTERNS[pattern]
  const off = pattern === 'none'
  return (
    <Section title="Patrón" className={className}>
      <div className="flex">
        <PopoverSelect
          id="patterns"
          label={`Patrón: ${label}`}
          value={
            <>
              <PatternThumb id={pattern} className="h-5" />
              <span className="truncate text-[13px]">{label}</span>
            </>
          }
        >
          {(close) => (
            <div className="grid max-h-[min(60dvh,24rem)] grid-cols-4 gap-x-1.5 gap-y-2 overflow-y-auto p-1 [--tile:44px]">
              {(Object.keys(PATTERNS) as Pattern[]).map((id) => (
                <Tile
                  key={id}
                  label={PATTERNS[id].label}
                  active={id === pattern}
                  onClick={() => {
                    setStyle({ pattern: id })
                    close()
                  }}
                >
                  <PatternThumb id={id} className="h-7" />
                </Tile>
              ))}
            </div>
          )}
        </PopoverSelect>
      </div>
      <StyleSlider name="patternCount" label="Cantidad" disabled={off} />
      <StyleSlider name="patternSize" label="Grosor" unit="%" disabled={off} />
      <StyleSlider name="patternOpacity" label="Intensidad" unit="%" disabled={off} />
    </Section>
  )
}
