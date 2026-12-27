import { useEffect, useRef } from 'react'
import { cleanCode, CODE, codeMetrics, FAMILY, MAX_CODE } from '../lib/code'
import { fitRatio, ratioValue } from '../lib/layout'
import { THEMES } from '../lib/languages'
import { render, type BackgroundCache } from '../lib/render'
import { currentContent, fontsReady, onRepaint } from '../lib/scene'
import { getState, setState, subscribe, useStore, useStyle } from '../lib/store'

const GAP = 2

export function Preview() {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const page = useStore((s) => s.page)

  // drawing skips React: state changes only schedule one paint per frame
  useEffect(() => {
    const box = stage.current!
    const view = canvas.current!
    const ctx = view.getContext('2d')!
    const cache: BackgroundCache = { key: '' }
    let room = { width: box.clientWidth, height: box.clientHeight }
    let frame = 0

    const paint = () => {
      frame = 0
      const { page, styles, code } = getState()
      const style = styles[page]
      const css = fitRatio(
        { width: Math.max(1, room.width - GAP), height: Math.max(1, room.height - GAP) },
        ratioValue(style.ratio),
      )
      const dpr = devicePixelRatio
      const size = { width: Math.round(css.width * dpr), height: Math.round(css.height * dpr) }
      if (view.width !== size.width || view.height !== size.height) {
        view.width = size.width
        view.height = size.height
        view.style.width = `${css.width}px`
        view.style.height = `${css.height}px`
      }
      const layout = render(ctx, size, style, currentContent(), cache)
      const area = editor.current
      if (!area || !layout) return
      // invisible textarea over the drawn code: native caret, selection and undo
      const { textX, width } = codeMetrics(code, style.lineNumbers)
      const k = layout.width / width / dpr
      const { left, top } = { left: view.offsetLeft, top: view.offsetTop }
      Object.assign(area.style, {
        left: `${left + layout.x / dpr + textX * k}px`,
        top: `${top + (layout.y + layout.bar) / dpr + CODE.top * k}px`,
        width: `${layout.width / dpr - textX * k}px`,
        height: `${layout.height / dpr - CODE.top * k}px`,
        fontSize: `${CODE.font * k}px`,
        lineHeight: `${CODE.line * k}px`,
      })
    }
    const schedule = () => void (frame ||= requestAnimationFrame(paint))

    const observer = new ResizeObserver(([entry]) => {
      room = entry.contentRect
      schedule()
    })
    observer.observe(box)
    onRepaint(schedule)
    const stop = subscribe(schedule)
    void fontsReady().then(schedule)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      stop()
    }
  }, [])

  return (
    <div ref={stage} className="relative flex size-full items-center justify-center">
      <canvas
        ref={canvas}
        role="img"
        aria-label="Vista previa de la imagen"
        className="checker rounded-sm"
        data-testid="preview"
      />
      {page === 'code' && <CodeEditor ref={editor} />}
    </div>
  )
}

function CodeEditor({ ref }: { ref: React.RefObject<HTMLTextAreaElement | null> }) {
  const code = useStore((s) => s.code)
  const theme = useStyle('theme')
  return (
    <textarea
      ref={ref}
      value={code}
      maxLength={MAX_CODE}
      onChange={(e) => setState({ code: cleanCode(e.target.value) })}
      onKeyDown={(e) => {
        // Escape first, then Tab, leaves the editor with the keyboard
        if (e.key === 'Escape') return e.currentTarget.blur()
        if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return
        e.preventDefault()
        // deprecated but the only insertion that keeps native undo
        document.execCommand('insertText', false, '  ')
      }}
      aria-label="Código. Pulsa Escape y luego Tab para salir."
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      wrap="off"
      style={{ fontFamily: FAMILY, caretColor: THEMES[theme][2] }}
      className="absolute resize-none overflow-hidden bg-transparent whitespace-pre text-transparent outline-none [font-variant-ligatures:none] selection:bg-sky-400/35 selection:text-transparent"
    />
  )
}
