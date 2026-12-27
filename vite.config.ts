import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// GitHub Pages serves under /<repo>/; locally it is /
const base = `${process.env.PAGES_BASE_PATH ?? ''}/`

// GitHub Pages cannot send headers, so the policy ships as a meta tag
function headTags(): Plugin {
  return {
    name: 'csp-and-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        // otherwise the fonts wait for the CSS and the text shifts when they arrive
        const fonts = Object.keys(bundle ?? {})
          .filter((file) => /(poppins-latin-\d+|grotesque-latin-wght)-normal.*\.woff2$/.test(file))
          .map((file) => `\n    <link rel="preload" href="${base}${file}" as="font" type="font/woff2" crossorigin />`)
          .join('')
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
        )
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          // the extension hands the capture over as a data URL
          "connect-src 'self' data:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; ')
        return html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />${fonts}`,
        )
      },
    },
  }
}

// syntax highlighting chunks, 3 MB in total: fetched and cached only when used
const HIGHLIGHT = 'assets/highlight/'

export default defineConfig({
  base,
  build: {
    rolldownOptions: {
      input: [resolve(import.meta.dirname, 'index.html'), resolve(import.meta.dirname, 'code/index.html')],
      output: {
        chunkFileNames: ({ moduleIds }) =>
          moduleIds.some((id) => id.includes('shiki')) ? `${HIGHLIGHT}[name]-[hash].js` : 'assets/[name]-[hash].js',
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    headTags(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg}', 'assets/*-latin-*.woff2'],
        globIgnores: [`${HIGHLIGHT}**`],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/highlight\//,
            handler: 'CacheFirst',
            options: { cacheName: 'highlight', expiration: { maxEntries: 60 } },
          },
        ],
      },
      manifest: {
        name: 'Screenshot Editor',
        short_name: 'Screenshot',
        description: 'Capturas y código listos para compartir',
        lang: 'es',
        display: 'standalone',
        theme_color: '#fafafa',
        background_color: '#fafafa',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  test: { environment: 'jsdom' },
})
