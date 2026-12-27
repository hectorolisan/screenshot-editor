import { ChevronsUpDown } from 'lucide-react'
import { type ComponentProps, type ReactNode } from 'react'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

const buttonBase = `inline-flex h-(--ctl) shrink-0 items-center justify-center gap-2 rounded-lg border bg-card text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50 ${focus}`

export const buttonClass = `${buttonBase} px-3`

export const iconButtonClass = `${buttonBase} w-(--ctl)`

export const solidClass = `inline-flex h-(--ctl) items-center justify-center gap-2 rounded-lg bg-foreground px-3 text-sm font-semibold whitespace-nowrap text-background transition-opacity hover:opacity-85 disabled:pointer-events-none disabled:opacity-45 ${focus}`

export const fieldClass =
  'flex h-(--ctl) w-full min-w-0 items-center gap-2 rounded-lg bg-muted px-2.5 text-xs outline-primary focus-within:outline-2'

export function Section({ title, aside, children, className = '', ...rest }: SectionProps) {
  return (
    <section className={`flex flex-col gap-(--gap) ${className}`} {...rest}>
      <div className="flex min-h-(--heading) shrink-0 items-center justify-between gap-3">
        <h2 className="text-[15px]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
type SectionProps = Omit<ComponentProps<'section'>, 'title'> & { title: string; aside?: ReactNode }

export function Segmented<T extends string>({ label, options, value, onChange, className = '' }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={`flex gap-0.5 rounded-lg border bg-muted p-[3px] ${className}`}>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`h-(--segment) flex-1 rounded-md border border-transparent px-1.5 text-xs whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground ${focus}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
type SegmentedProps<T extends string> = {
  label: string
  options: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
  className?: string
}

export function Tile({ label, active, onClick, children, labelClass = '', style }: TileProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className="group flex min-w-0 flex-1 flex-col items-center gap-1.5 text-muted-foreground outline-none aria-pressed:text-primary"
    >
      <span
        style={style}
        className="flex h-(--tile) w-full items-center justify-center overflow-hidden rounded-lg border bg-muted transition-colors group-hover:border-muted-foreground/50 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary group-aria-pressed:border-primary group-aria-pressed:bg-primary-soft group-aria-pressed:ring-[0.5px] group-aria-pressed:ring-primary"
      >
        {children}
      </span>
      <span className={`text-[11px] leading-4 font-medium whitespace-nowrap ${labelClass}`}>{label}</span>
    </button>
  )
}
type TileProps = {
  label: string
  active: boolean
  onClick: () => void
  children: ReactNode
  labelClass?: string
  style?: React.CSSProperties
}

export function Slider({ label, value, limits: [min, max], unit = '', disabled, onChange }: SliderProps) {
  const percent = ((value - min) / (max - min)) * 100
  return (
    <label className="relative flex h-(--slider) min-w-0 shrink-0 touch-pan-y items-center justify-between overflow-hidden rounded-lg bg-muted px-3 text-xs font-medium outline-primary has-focus-visible:outline-2 has-disabled:opacity-45">
      {/* transform keeps the drag on the compositor */}
      <span
        aria-hidden
        style={{ transform: `translateX(${percent - 100}%)` }}
        className="absolute inset-0 border-b-[3px] border-primary bg-primary-fill"
      />
      <span className="relative">{label}</span>
      <span className="relative font-semibold tabular-nums">
        {value} {unit}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        aria-label={label}
        aria-valuetext={`${value} ${unit}`.trim()}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className="slider absolute inset-0 size-full cursor-ew-resize opacity-0 disabled:cursor-not-allowed"
      />
    </label>
  )
}
type SliderProps = {
  label: string
  value: number
  limits: readonly [number, number]
  unit?: string
  disabled?: boolean
  onChange: (value: number) => void
}

export function PopoverSelect({ id, label, value, onClose, children }: PopoverSelectProps) {
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={label}
        className={`${buttonClass} min-w-0 flex-1`}
        style={{ anchorName: `--${id}` }}
      >
        {value}
        <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <div
        id={id}
        popover="auto"
        style={{ positionAnchor: `--${id}` }}
        onToggle={(e) => e.newState === 'closed' && onClose?.()}
        className="m-0 my-1 w-80 max-w-[calc(100vw-2rem)] rounded-xl border bg-card p-2 text-foreground shadow-xl [position-area:bottom_span-right] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline] not-supports-[position-area:bottom]:m-auto"
      >
        {children(() => document.getElementById(id)?.hidePopover())}
      </div>
    </>
  )
}
type PopoverSelectProps = {
  id: string
  label: string
  value: ReactNode
  onClose?: () => void
  children: (close: () => void) => ReactNode
}
