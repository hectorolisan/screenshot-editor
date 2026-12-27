import { Ban, Type } from 'lucide-react'
import { ratioValue } from '../lib/layout'
import { setStyle, useStyle } from '../lib/store'
import { BAR_TEXT_MAX, LIMITS, RATIOS, type Bar, type Shadow } from '../lib/style'
import { fieldClass, Section, Segmented, Slider, Tile } from './ui'

export function Ratio({ className = '' }: { className?: string }) {
  const ratio = useStyle('ratio')
  return (
    <Section title="Proporción" className={className}>
      <div className="flex gap-1.5">
        {RATIOS.map((id) => {
          const value = ratioValue(id)
          return (
            <Tile key={id} label={id} active={id === ratio} onClick={() => setStyle({ ratio: id })}>
              <span
                className="rounded-[2.5px] border-[1.5px] border-current"
                style={{ width: 20 * Math.min(1, value), height: 20 / Math.max(1, value) }}
              />
            </Tile>
          )
        })}
      </div>
    </Section>
  )
}

const BARS: [Bar, string][] = [
  ['none', 'Sin barra'],
  ['macos', 'macOS'],
  ['windows', 'Windows'],
  ['browser', 'Navegador'],
]

function BarThumb({ bar }: { bar: Bar }) {
  if (bar === 'none') return <Ban className="size-4" aria-hidden />
  return (
    <svg viewBox="0 0 38 26" className="h-[26px] fill-none stroke-current" aria-hidden>
      <path d="M1 8V4a3 3 0 0 1 3-3h30a3 3 0 0 1 3 3v4z" className="fill-current stroke-none opacity-30" />
      <rect x=".6" y=".6" width="36.8" height="24.8" rx="3.4" strokeWidth="1.2" />
      {bar === 'windows' ? (
        <path d="M22 5h3m2.5-1.5h3v3h-3zM33 3.5l2.5 3m0-3-2.5 3" strokeWidth=".9" />
      ) : (
        <path d="M4.5 4.6h.01M8 4.6h.01M11.5 4.6h.01" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {bar === 'browser' && <path d="M17 4.6h15" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  )
}

export function WindowBar({ className = '' }: { className?: string }) {
  const bar = useStyle('bar')
  const text = useStyle('barText')
  return (
    <Section title="Barra de ventana" className={className}>
      <div className="flex gap-1.5">
        {BARS.map(([id, label]) => (
          <Tile key={id} label={label} active={id === bar} onClick={() => setStyle({ bar: id })}>
            <BarThumb bar={id} />
          </Tile>
        ))}
      </div>
      <label className={fieldClass}>
        <Type className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          value={text}
          maxLength={BAR_TEXT_MAX}
          disabled={bar === 'none'}
          onChange={(e) => setStyle({ barText: e.target.value })}
          placeholder="Título o URL (opcional)"
          aria-label="Texto de la barra"
          className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground disabled:opacity-50"
        />
      </label>
    </Section>
  )
}

const SHADOWS: [Shadow, string][] = [
  ['none', 'No'],
  ['low', 'Baja'],
  ['medium', 'Media'],
  ['high', 'Alta'],
]

export function Framing({ className = '' }: { className?: string }) {
  return (
    <Section title="Encuadre" className={className}>
      <StyleSlider name="padding" label="Padding" unit="%" />
      <StyleSlider name="zoom" label="Zoom" unit="%" />
      <StyleSlider name="radius" label="Radio" unit="px" />
      <ShadowPicker />
    </Section>
  )
}

type StyleSliderProps = {
  name: Exclude<keyof typeof LIMITS, 'angle'>
  label: string
  unit?: string
  disabled?: boolean
}

export function StyleSlider({ name, ...rest }: StyleSliderProps) {
  const value = useStyle(name)
  return <Slider {...rest} value={value} limits={LIMITS[name]} onChange={(v) => setStyle({ [name]: v })} />
}

function ShadowPicker() {
  const shadow = useStyle('shadow')
  return (
    <div className="flex items-center gap-3 text-xs font-medium">
      Sombra
      <Segmented
        label="Sombra"
        options={SHADOWS}
        value={shadow}
        onChange={(id) => setStyle({ shadow: id })}
        className="flex-1"
      />
    </div>
  )
}
