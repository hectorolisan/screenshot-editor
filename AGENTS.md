# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Project

**Screenshot Editor** turns screenshots (`/`) and code snippets (`/code/`) into images ready to share.
Static site, no backend: Vite 8 + React 19 + TypeScript 7 + Tailwind CSS 4 + Canvas 2D + Shiki 4.
`extension/` holds the companion browser extension (Chrome, Brave, Firefox). All visible content is in Spanish.

## Commands

- `pnpm install` — install dependencies
- `pnpm dev` — dev server at localhost:5173
- `pnpm build` — `tsc -b && vite build` into `./dist/`
- `pnpm test` — Vitest (`environment: 'jsdom'`, configured in `vite.config.ts`)
- `pnpm lint` / `pnpm format` / `pnpm format:check` — Oxlint / Prettier
- `pnpm -C trailer render` — render the promotional video into `trailer/renders/` (HyperFrames, needs FFmpeg);
  `pnpm -C trailer vertical` renders it at 1080×1920
- `pnpm extension` — pack the committed `extension/` into `screenshot-editor.zip`

`ci.yml` runs lint, format check, tests and build. `deploy.yml` publishes to GitHub Pages after a
successful `CI` run on `main`. `release.yml` publishes the extension zip as a GitHub release when a
tag `extension-v<manifest version>` is pushed.

## Architecture

- `lib/store.ts`: external store. `styles` has one `Style` per page. `setStyle` saves with a debounce.
- `lib/style.ts`: every option, its limits and defaults. `parseStyle` validates what `localStorage` returns:
  a new option needs a type, a default and a line there.
- `lib/layout.ts` (pure geometry) and `lib/render.ts` (drawing) serve both the preview and the export.
  All lengths scale with `unit`, never with CSS pixels.
- `components/Preview.tsx` paints outside React, once per frame at most. The background is cached, so
  add any new background option to `backgroundKey`.
- `/code/`: a transparent `<textarea>` lies over the drawn code. Its metrics come from `lib/code.ts`.
- `lib/highlight.ts` loads Shiki lazily. Its chunks go to `assets/highlight/`, out of the PWA precache.
- Extension: `lib/extension.ts` (page), `content.js` (bridge) and `background.js` talk through
  `postMessage` and `chrome.runtime`. Both ends validate origin and shape.

- `trailer/`: the video. `src/film.ts` packs the real editor and `lib/render.ts`; `scripts/trailer.js` animates them by
  time. The times match `scripts/soundtrack.mjs`. `V` marks what changes in
  the vertical version. The webs on screen are made up (`shots/`, `pnpm -C trailer shots`).

## Conventions

- One extension codebase for all browsers: no bundler, no required permissions beyond `activeTab` and
  `storage`. `<all_urls>` is optional, only for the automatic capture by URL.
- Every control must fit on screen without scrolling from 1024×585 up. Sizes are CSS variables in `index.css`.
- Build URLs from `import.meta.env.BASE_URL`: Pages serves under `/screenshot-editor/`.
- The CSP is a meta tag generated at build time in `vite.config.ts`.
