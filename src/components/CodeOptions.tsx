import { Check, ListOrdered, Search } from 'lucide-react'
import { useState } from 'react'
import { LANGS, THEMES, type Lang, type ThemeId } from '../lib/languages'
import { setStyle, useStyle } from '../lib/store'
import { iconButtonClass, PopoverSelect, Section, Tile } from './ui'

const fold = (text: string) => text.toLowerCase()

const focusOnOpen = (input: HTMLInputElement | null) => input?.setAttribute('autofocus', '')

function LanguagePicker() {
  const lang = useStyle('lang')
  const [query, setQuery] = useState('')
  const matches = (Object.keys(LANGS) as Lang[]).filter((id) => fold(LANGS[id][0]).includes(fold(query.trim())))

  return (
    <PopoverSelect
      id="languages"
      label={`Lenguaje: ${LANGS[lang][0]}`}
      onClose={() => setQuery('')}
      value={
        <>
          <span className="size-[11px] shrink-0 rounded-full" style={{ background: LANGS[lang][1] }} />
          <span className="truncate text-[13px]">{LANGS[lang][0]}</span>
        </>
      }
    >
      {(close) => {
        const choose = (id: Lang) => {
          setStyle({ lang: id })
          close()
        }
        return (
          <>
            <label className="mb-1.5 flex h-9 items-center gap-2 rounded-lg bg-muted px-2.5 text-xs">
              <Search className="size-3.5 text-muted-foreground" aria-hidden />
              <input
                // native attribute: the browser focuses it when the popover opens; React only focuses on mount
                ref={focusOnOpen}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && matches[0] && choose(matches[0])}
                placeholder="Buscar lenguaje"
                aria-label="Buscar lenguaje"
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </label>
            <div className="grid max-h-[min(50dvh,22rem)] grid-cols-2 gap-0.5 overflow-y-auto">
              {matches.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === lang}
                  onClick={() => choose(id)}
                  className="flex h-8 items-center gap-2 rounded-md px-2 text-left text-xs outline-primary hover:bg-muted focus-visible:outline-2 aria-pressed:bg-primary-soft aria-pressed:font-medium aria-pressed:text-primary"
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: LANGS[id][1] }} />
                  <span className="flex-1">{LANGS[id][0]}</span>
                  {id === lang && <Check className="size-3.5" aria-hidden />}
                </button>
              ))}
              {!matches.length && <p className="col-span-2 p-2 text-xs text-muted-foreground">Sin resultados</p>}
            </div>
          </>
        )
      }}
    </PopoverSelect>
  )
}

// x, row, width and colour index of each bar
const BARS = [
  [0, 0, 14, 3],
  [17, 0, 22, 4],
  [6, 1, 26, 5],
  [6, 2, 12, 4],
  [21, 2, 18, 3],
] as const

export function CodeOptions({ className = '' }: { className?: string }) {
  const theme = useStyle('theme')
  const lineNumbers = useStyle('lineNumbers')
  return (
    <Section
      title="Código"
      className={className}
      aside={<span className="hidden text-xs text-muted-foreground compact:block">{THEMES[theme][0]}</span>}
    >
      <div className="flex gap-1.5">
        <LanguagePicker />
        <button
          type="button"
          aria-pressed={lineNumbers}
          aria-label="Números de línea"
          title="Números de línea"
          onClick={() => setStyle({ lineNumbers: !lineNumbers })}
          className={`${iconButtonClass} aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary`}
        >
          <ListOrdered className="size-4" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-x-1.5 gap-y-2 [--tile:56px] compact:grid-cols-6 compact:[--tile:36px]">
        {(Object.keys(THEMES) as ThemeId[]).map((id) => (
          <Tile
            key={id}
            label={THEMES[id][0]}
            active={id === theme}
            onClick={() => setStyle({ theme: id })}
            style={{ background: THEMES[id][1] }}
            labelClass="compact:hidden"
          >
            <svg viewBox="0 0 39 24" className="h-6 compact:h-4" aria-hidden>
              {BARS.map(([x, row, width, color]) => (
                <rect key={`${x}-${row}`} x={x} y={row * 10} width={width} height="4" rx="2" fill={THEMES[id][color]} />
              ))}
            </svg>
          </Tile>
        ))}
      </div>
    </Section>
  )
}
