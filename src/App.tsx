import { AppWindow, CodeXml, Frame, Grid3x3, ImageUp, Palette, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Background, Patterns } from './components/Background'
import { CodeOptions } from './components/CodeOptions'
import { Framing, Ratio, WindowBar } from './components/Frame'
import { Header, Logo, PageMenu } from './components/Header'
import { Origin } from './components/Origin'
import { Stage } from './components/Stage'
import { listenExtension } from './lib/extension'
import { imageFrom, loadImage } from './lib/image'
import { getState, useStore } from './lib/store'

const TABS = [
  ['origin', 'Origen', ImageUp],
  ['ratio', 'Proporción', Frame],
  ['bar', 'Barra', AppWindow],
  ['fill', 'Fondo', Palette],
  ['pattern', 'Patrón', Grid3x3],
  ['framing', 'Encuadre', SlidersHorizontal],
] as const

type Tab = (typeof TABS)[number][0]

function useImageInput() {
  useEffect(() => {
    const take = (event: Event, data: DataTransfer | null) => {
      const file = getState().page === 'image' && imageFrom(data)
      if (!file) return
      event.preventDefault()
      void loadImage(file, file.name)
    }
    const onPaste = (e: ClipboardEvent) => take(e, e.clipboardData)
    const onDrop = (e: DragEvent) => {
      // a missed drop must not navigate away to the file
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
      take(e, e.dataTransfer)
    }
    const onDragOver = (e: DragEvent) => e.dataTransfer?.types.includes('Files') && e.preventDefault()
    addEventListener('paste', onPaste)
    addEventListener('drop', onDrop)
    addEventListener('dragover', onDragOver)
    return () => {
      removeEventListener('paste', onPaste)
      removeEventListener('drop', onDrop)
      removeEventListener('dragover', onDragOver)
    }
  }, [])
}

export default function App() {
  const page = useStore((s) => s.page)
  const [tab, setTab] = useState<Tab>('origin')
  useImageInput()
  useEffect(listenExtension, [])

  // phones show one section at a time; wider screens show all
  const at = (id: Tab) => (id === tab ? '' : 'max-md:hidden')
  const right = tab === 'fill' || tab === 'pattern'
  const panel = 'flex min-h-0 flex-col gap-(--section) overflow-y-auto bg-card p-4 compact:py-3.5'

  return (
    <div className="flex h-dvh flex-col overflow-hidden lg:grid lg:grid-cols-[288px_minmax(0,1fr)_304px] lg:grid-rows-[64px_minmax(0,1fr)] compact:lg:grid-rows-[56px_minmax(0,1fr)]">
      <Header />
      <Stage />
      <div className="border-t max-md:max-h-[55dvh] max-md:shrink-0 max-md:overflow-y-auto md:max-lg:grid md:max-lg:h-[min(556px,60dvh)] md:max-lg:grid-cols-2 lg:contents">
        <aside
          aria-label="Contenido y encuadre"
          className={`${panel} ${right ? 'max-md:hidden' : ''} lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:border-r compact:justify-between`}
        >
          <div className="flex flex-col gap-(--section) max-lg:hidden">
            <div className="flex items-center gap-2.5">
              <Logo />
              <div aria-hidden className="leading-none">
                <p className="font-heading font-extrabold tracking-[-0.01em]">Screenshot</p>
                <p className="mt-1 text-[10px] font-semibold tracking-[3px] text-muted-foreground">EDITOR</p>
              </div>
            </div>
            <PageMenu />
          </div>
          {page === 'image' ? <Origin className={at('origin')} /> : <CodeOptions className={at('origin')} />}
          <Ratio className={at('ratio')} />
          <WindowBar className={at('bar')} />
          <Framing className={at('framing')} />
        </aside>
        <aside
          aria-label="Fondo y patrón"
          className={`${panel} ${right ? '' : 'max-md:hidden'} md:border-l lg:col-start-3 lg:row-start-2`}
        >
          <Background className={at('fill')} />
          <hr className="max-md:hidden" />
          <Patterns className={at('pattern')} />
        </aside>
      </div>
      <nav
        aria-label="Ajustes"
        className="flex gap-1 border-t bg-card p-1 pb-[max(4px,env(safe-area-inset-bottom))] md:hidden"
      >
        {TABS.map(([id, label, Icon]) => {
          const code = id === 'origin' && page === 'code'
          const TabIcon = code ? CodeXml : Icon
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === tab}
              onClick={() => setTab(id)}
              className="flex h-13 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-medium text-muted-foreground outline-primary focus-visible:outline-2 aria-pressed:bg-primary-soft aria-pressed:text-primary"
            >
              <TabIcon className="size-4.5" aria-hidden />
              {code ? 'Código' : label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
