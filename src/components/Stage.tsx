import { Check, ExternalLink, Puzzle, Upload, X } from 'lucide-react'
import { focusTab, INSTALL_URL } from '../lib/extension'
import { setState, useStore } from '../lib/store'
import { Credit } from './Credit'
import { ResetButton } from './Header'
import { FileButton, UrlForm } from './Origin'
import { Preview } from './Preview'
import { buttonClass, solidClass } from './ui'

const cancel = () => setState({ capture: null })

function Card() {
  const capture = useStore((s) => s.capture)
  const visible = useStore((s) => s.page === 'image' && (!s.image || s.capture))
  if (!visible) return null
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto p-4">
      <div
        role={capture ? 'dialog' : undefined}
        aria-labelledby="card-title"
        className="flex w-full max-w-[440px] flex-col items-center gap-4 rounded-[14px] bg-card p-7 text-center text-[13px] shadow-[0_20px_60px_rgb(0_0_0/0.25)] [--ctl:42px] max-md:gap-3 max-md:p-5"
      >
        {!capture && (
          <>
            <h2 id="card-title" className="text-[22px]">
              Suelta aquí tu captura
            </h2>
            <p className="text-muted-foreground">PNG, JPG o WEBP. También puedes pegarla con Ctrl + V.</p>
            <FileButton className={`${solidClass} w-full`}>
              <Upload className="size-4" aria-hidden />
              Elegir imagen
            </FileButton>
            <p className="flex w-full items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border max-lg:hidden">
              o captura una web con la extensión
            </p>
            <UrlForm label="Capturar" />
          </>
        )}
        {capture?.step === 'install' && (
          <>
            <h2 id="card-title" className="text-[22px]">
              Instala la extensión
            </h2>
            <p className="text-muted-foreground">
              Las webs se capturan desde tu navegador. Instala la extensión y recarga esta página para usar la captura
              por URL.
            </p>
            <a href={INSTALL_URL} target="_blank" rel="noopener noreferrer" className={`${solidClass} w-full`}>
              <Puzzle className="size-4" aria-hidden />
              Instalar en Chrome o Brave
            </a>
          </>
        )}
        {capture?.step === 'capturing' && (
          <>
            <h2 id="card-title" className="text-[22px]">
              Capturando la web
            </h2>
            <p className="text-muted-foreground">
              <strong className="font-medium break-all text-foreground">{capture.host}</strong> se abre un momento en
              otra pestaña y la captura llega aquí sola. La primera vez, el navegador te pedirá permiso.
            </p>
          </>
        )}
        {capture?.step === 'waiting' && (
          <>
            <h2 id="card-title" className="text-[22px]">
              Haz clic en la extensión
            </h2>
            <p className="text-muted-foreground">
              <strong className="font-medium break-all text-foreground">{capture.host}</strong> está abierta en otra
              pestaña. Déjala como quieras y pulsa el icono de la extensión: la captura se abrirá aquí.
            </p>
            <button type="button" onClick={focusTab} className={`${solidClass} w-full`}>
              <ExternalLink className="size-4" aria-hidden />
              Ir a la pestaña
            </button>
          </>
        )}
        {capture && (
          <button type="button" onClick={cancel} className={`${buttonClass} w-full`}>
            <X className="size-4" aria-hidden />
            Cancelar
          </button>
        )}
      </div>
    </div>
  )
}

function Notice() {
  const notice = useStore((s) => s.notice)
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-4">
      {notice && (
        <p
          className={`rounded-lg border bg-card px-3 py-2 text-xs font-medium shadow-lg ${notice.bad ? 'text-bad' : ''}`}
        >
          {notice.text}
        </p>
      )}
    </div>
  )
}

export function Stage() {
  return (
    <main className="relative flex min-h-0 min-w-0 flex-1 flex-col lg:col-start-2 lg:row-start-2">
      <Notice />
      <div className="relative min-h-0 flex-1 p-4 md:pb-2 lg:p-5 lg:pb-2">
        <Preview />
        <Card />
      </div>
      <footer className="flex h-10 shrink-0 items-center justify-between gap-4 px-5 max-md:hidden">
        <Credit />
        <div className="flex items-center gap-4 text-xs whitespace-nowrap">
          <span className="flex items-center gap-1.5 text-muted-foreground max-xl:hidden md:max-lg:flex">
            <Check className="size-3.5 text-primary" aria-hidden />
            Estilo guardado
          </span>
          <ResetButton />
        </div>
      </footer>
    </main>
  )
}
