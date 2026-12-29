# Screenshot Editor

Turns screenshots and code snippets into **images ready to share**: background, window frame, shadow and export.
Everything runs in the browser: images and code never leave the device. A companion extension captures any tab and opens it in the editor.

- **Vite 8** + **React 19** + **TypeScript 7** — static site, no backend.
- **Canvas 2D** — one drawing path for the preview and the export, so both always match.
- **Tailwind CSS 4** — light/dark mode, every control on screen without scrolling.
- **Shiki 4** — syntax highlighting, each grammar and theme loaded on demand.
- **WebExtensions (Manifest V3)** — one extension for Chrome, Brave and Firefox.
- **vite-plugin-pwa** — installable, works offline.
- **Fontsource** — self-hosted fonts; **react-colorful** — color picker; **Lucide** — icons.
- **Vitest** — unit tests; **Oxlint** + **Prettier** — lint and format.
- **pnpm** — package manager.

![cover](./public/cover.webp)

## Screens

| Screen            | Content                                                                          |
| :---------------- | :------------------------------------------------------------------------------- |
| Imagen (`/`)      | PNG, JPG or WEBP by file picker, drag and drop, paste, or a web page (extension) |
| Código (`/code/`) | Code typed on the canvas: 20 languages, 6 themes, line numbers                   |

- **Frame**: 6 aspect ratios, macOS, Windows and browser bars with optional text, padding, zoom, radius and shadow.
- **Background**: solid or gradient (presets and custom colors) and 13 patterns with count, size and intensity.
- **Export**: PNG, JPG or WEBP in 6 resolutions, or copy to the clipboard.
- **Style** is saved in `localStorage`, separately for each screen. Images and code are not stored.

## Browser extension

The **Screenshot Editor** extension captures the visible part of a tab and opens it in the editor. It also powers the URL field of the web: type the address and the extension opens it, captures it and returns to the editor.

It installs with `activeTab` and `storage` only: it can see a tab only after a click on its icon. The first capture by URL asks for access to all sites, which browsers require to capture without that click. If you decline, prepare the page and click the icon instead. See the [privacy policy](https://hectorolisan.github.io/screenshot-editor/privacy.html).

- **Chrome** and **Brave**: install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/donmojaoenadbcinhfnhjdddhnpcmmld).
- **Firefox** (140 or later): download [`screenshot-editor.zip`](https://github.com/hectorolisan/screenshot-editor/releases/latest/download/screenshot-editor.zip), unzip it, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select its `manifest.json`. Firefox removes it on restart until it is signed by Mozilla.

`pnpm extension` builds `screenshot-editor.zip` from the last commit, ready for the store. To publish a release, bump `version` in `extension/manifest.json` and push a matching tag, such as `extension-v1.1.0`.

## Project Structure

```
/
├── code/
│   └── index.html          # Entry of /code/
├── extension/              # Browser extension, plain JavaScript
│   ├── icons/
│   ├── background.js       # Capture and tab handling
│   ├── content.js          # Bridge with the web
│   └── manifest.json
├── public/
│   ├── cover.webp
│   ├── favicon.svg
│   └── privacy.html        # Privacy policy of the web and the extension
├── src/
│   ├── components/
│   │   ├── Background.tsx  # Colors, gradients and patterns
│   │   ├── CodeOptions.tsx # Language, theme, line numbers
│   │   ├── Credit.tsx      # Footer credit
│   │   ├── Frame.tsx       # Ratio, window bar, framing
│   │   ├── Header.tsx      # Page menu, copy, download
│   │   ├── Origin.tsx      # File picker and URL field
│   │   ├── Preview.tsx     # Canvas and code editor
│   │   ├── Stage.tsx       # Canvas area and dialogs
│   │   └── ui.tsx          # Shared controls
│   ├── lib/
│   │   ├── layout.ts       # Canvas geometry
│   │   ├── render.ts       # Canvas drawing
│   │   ├── store.ts        # State and persistence
│   │   ├── style.ts        # Options, defaults, validation
│   │   └── …
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── trailer/                # Promotional video, made with the real editor
├── index.html
└── vite.config.ts
```

## Available Scripts

| Command                    | Action                                          |
| :------------------------- | :---------------------------------------------- |
| `pnpm install`             | Install dependencies                            |
| `pnpm dev`                 | Start the dev server at `localhost:5173`        |
| `pnpm build`               | Type-check and build into `./dist/`             |
| `pnpm preview`             | Serve the production build                      |
| `pnpm test`                | Run the unit tests                              |
| `pnpm lint`                | Run Oxlint                                      |
| `pnpm format`              | Format with Prettier                            |
| `pnpm format:check`        | Check the format                                |
| `pnpm extension`           | Pack the extension into `screenshot-editor.zip` |
| `pnpm -C trailer render`   | Render the video into `trailer/renders/`        |
| `pnpm -C trailer vertical` | Render it at 1080×1920 for phones               |

> You can also use `npm` or `bun` if you prefer.

---

Developed by Héctor Olivares Sánchez.
Inspired by [PostSpark](https://postspark.app/).
