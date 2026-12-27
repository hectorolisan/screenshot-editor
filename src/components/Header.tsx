import { ChevronDown, CodeXml, Copy, Download, Image, Moon, Scan, Settings2, Sun, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { codeName, copy, download } from '../lib/export'
import { outputSize } from '../lib/layout'
import { goTo, hrefOf } from '../lib/route'
import { resetStyle, setStyle, useStore, useStyle } from '../lib/store'
import type { Format, Page, Resolution } from '../lib/style'
import { applyMode, storedMode } from '../lib/theme'
import { Credit } from './Credit'
import { iconButtonClass, Segmented } from './ui'

const PAGES = [
  ['image', 'Imagen', Image],
  ['code', 'Código', CodeXml],
] as const satisfies [Page, string, unknown][]

export function Logo() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground text-background">
      <Scan className="size-4" aria-hidden />
    </span>
  )
}

export function PageMenu({ className = '' }: { className?: string }) {
  const page = useStore((s) => s.page)
  return (
    <nav aria-label="Editor" className={`flex gap-1 ${className}`}>
      {PAGES.map(([id, label, Icon]) => (
        <a
          key={id}
          href={hrefOf(id)}
          aria-current={id === page ? 'page' : undefined}
          aria-label={label}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            goTo(id)
          }}
          className="flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-primary transition-colors hover:text-foreground focus-visible:outline-2 aria-[current]:bg-primary-soft aria-[current]:text-primary max-md:size-10 max-md:px-0 lg:h-(--ctl) lg:flex-1"
        >
          <Icon className="size-4" aria-hidden />
          <span className="max-md:hidden">{label}</span>
        </a>
      ))}
    </nav>
  )
}

function ThemeButton({ className = '' }: { className?: string }) {
  const [mode, setMode] = useState(storedMode)
  const next = mode === 'dark' ? 'light' : 'dark'
  const Icon = mode === 'dark' ? Sun : Moon
  return (
    <button
      type="button"
      className={`${iconButtonClass} ${className}`}
      aria-label={mode === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
      onClick={() => {
        applyMode(next)
        setMode(next)
      }}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  )
}

export function ResetButton() {
  return (
    <button
      type="button"
      onClick={resetStyle}
      className="inline-flex items-center gap-1.5 rounded text-xs font-medium outline-primary hover:underline focus-visible:outline-2"
    >
      <Undo2 className="size-3.5" aria-hidden />
      Restablecer estilo
    </button>
  )
}

const FORMATS: [Format, string][] = [
  ['png', 'PNG'],
  ['jpg', 'JPG'],
  ['webp', 'WEBP'],
]
const label = (id: Resolution): [Resolution, string] => [id, id.replace('x', '×')]
const DESKTOP = (['800x600', '1280x720', '1920x1080'] as const).map(label)
const MOBILE = (['600x800', '720x1280', '1080x1920'] as const).map(label)

const useOutput = () => {
  const ratio = useStyle('ratio')
  const { width, height } = outputSize(useStyle('resolution'), ratio)
  return { ratio, text: `${width} × ${height}` }
}

function ExportOptions() {
  const format = useStyle('format')
  const resolution = useStyle('resolution')
  const output = useOutput()
  const pick = (id: Resolution) => setStyle({ resolution: id })
  return (
    <div
      id="export-options"
      popover="auto"
      className="fixed inset-auto top-[58px] right-5 m-0 w-80 max-w-[calc(100vw-2rem)] rounded-xl border bg-card p-4 text-xs text-foreground shadow-xl max-lg:right-4"
    >
      <div className="flex flex-col gap-3.5 [--segment:28px]">
        <div className="flex flex-col gap-1.5 text-muted-foreground">
          Formato
          <Segmented label="Formato" options={FORMATS} value={format} onChange={(id) => setStyle({ format: id })} />
        </div>
        <div className="flex flex-col gap-1.5 text-muted-foreground">
          Escritorio
          <Segmented label="Resolución de escritorio" options={DESKTOP} value={resolution} onChange={pick} />
        </div>
        <div className="flex flex-col gap-1.5 text-muted-foreground">
          Móvil
          <Segmented label="Resolución de móvil" options={MOBILE} value={resolution} onChange={pick} />
        </div>
        <p className="flex justify-between border-t pt-3 text-muted-foreground">
          Salida en {output.ratio}
          <strong className="font-semibold text-foreground">{output.text} px</strong>
        </p>
        <div className="flex flex-col gap-3 border-t pt-3 md:hidden">
          <div className="flex items-center justify-between">
            <ResetButton />
            <ThemeButton />
          </div>
          <Credit />
        </div>
      </div>
    </div>
  )
}

function FileInfo() {
  const page = useStore((s) => s.page)
  const image = useStore((s) => s.image)
  // subscribes to the language, which gives the extension
  useStyle('lang')
  const [title, detail] =
    page === 'code'
      ? [codeName(), 'Haz clic en el código para editarlo']
      : image
        ? [image.name, `${image.width} × ${image.height} px`]
        : ['Sin captura', 'El lienzo ya usa tu último estilo']
  return (
    <div className="mr-auto min-w-0 max-lg:hidden">
      <p className="truncate font-heading leading-tight font-extrabold">{title}</p>
      <p className="truncate text-xs text-muted-foreground">{detail}</p>
    </div>
  )
}

export function Header() {
  const empty = useStore((s) => s.page === 'image' && !s.image)
  const format = useStyle('format')
  const output = useOutput()
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4 [--ctl:36px] max-md:border-0 max-md:[--ctl:40px] lg:col-span-2 lg:col-start-2 lg:h-auto lg:px-5">
      <h1 className="sr-only">Screenshot Editor</h1>
      <div className="mr-auto flex items-center gap-2 lg:hidden">
        <Logo />
        <PageMenu />
      </div>
      <FileInfo />
      <ThemeButton className="max-md:hidden" />
      <button
        type="button"
        popoverTarget="export-options"
        className={`${iconButtonClass} md:hidden`}
        aria-label="Opciones"
      >
        <Settings2 className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => void copy()}
        disabled={empty}
        className={`${iconButtonClass} lg:w-auto lg:px-3`}
        aria-label="Copiar imagen"
      >
        <Copy className="size-4" aria-hidden />
        <span className="max-lg:hidden">Copiar</span>
      </button>
      <div className="flex h-(--ctl) items-stretch rounded-lg bg-foreground text-background has-disabled:opacity-45">
        <button
          type="button"
          onClick={() => void download()}
          disabled={empty}
          className="flex items-center gap-2 rounded-l-lg px-3 text-sm font-semibold outline-offset-2 outline-primary hover:opacity-85 focus-visible:outline-2 disabled:pointer-events-none max-md:rounded-lg"
        >
          <Download className="size-4" aria-hidden />
          Descargar
        </button>
        <button
          type="button"
          popoverTarget="export-options"
          disabled={empty}
          aria-label={`Formato y resolución: ${format.toUpperCase()} ${output.text}`}
          className="my-2 flex items-center gap-2 border-l border-background/30 px-3 text-xs outline-offset-2 outline-primary hover:opacity-85 focus-visible:outline-2 disabled:pointer-events-none max-md:hidden"
        >
          <span className="tabular-nums">
            {format.toUpperCase()} {output.text}
          </span>
          <ChevronDown className="size-3.5" aria-hidden />
        </button>
      </div>
      <ExportOptions />
    </header>
  )
}
