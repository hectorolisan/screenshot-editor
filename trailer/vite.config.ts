// Packs the real editor for the film: its renderer and its interface, as one script for index.html.
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { highlight } from '../src/lib/highlight'
import { THEMES, type Lang, type ThemeId } from '../src/lib/languages'
import { SNIPPETS } from './src/snippets'

const here = import.meta.dirname

// The film is drawn frame by frame, out of order: its preview paints when told, not on requestAnimationFrame,
// and Shiki stays out of the bundle.
const swap: Plugin = {
  name: 'film-swap',
  enforce: 'pre',
  resolveId: (id) =>
    id.endsWith('/Preview') ? resolve(here, 'src/Preview.tsx') : id.endsWith('/highlight') ? '\0highlight' : null,
  load: (id) => (id === '\0highlight' ? 'export const highlight = async () => []' : null),
}

// Coloured at build time, because Shiki loads its grammars async.
const tokens = Object.fromEntries(
  await Promise.all(
    Object.entries(SNIPPETS).map(async ([lang, code]) => [
      lang,
      Object.fromEntries(
        await Promise.all(
          (Object.keys(THEMES) as ThemeId[]).map(async (id) => [id, await highlight(code, lang as Lang, id)]),
        ),
      ),
    ]),
  ),
)

export default defineConfig({
  root: resolve(here, '..'),
  publicDir: false,
  define: { __TOKENS__: JSON.stringify(tokens), 'process.env.NODE_ENV': '"production"' },
  plugins: [swap, react(), tailwindcss()],
  build: {
    outDir: resolve(here, 'assets/app'),
    lib: {
      entry: resolve(here, 'src/film.ts'),
      formats: ['iife'],
      name: 'SE',
      fileName: () => 'app.js',
      cssFileName: 'app',
    },
  },
})
