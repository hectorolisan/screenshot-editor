import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRawEngine } from 'shiki/engine/javascript'
import type { Token } from './code'
import { THEMES as THEME_INFO, type Lang, type ThemeId } from './languages'

// one chunk per grammar and theme, fetched only when chosen
const LANGS = {
  javascript: () => import('@shikijs/langs-precompiled/javascript'),
  typescript: () => import('@shikijs/langs-precompiled/typescript'),
  python: () => import('@shikijs/langs-precompiled/python'),
  java: () => import('@shikijs/langs-precompiled/java'),
  csharp: () => import('@shikijs/langs-precompiled/csharp'),
  php: () => import('@shikijs/langs-precompiled/php'),
  c: () => import('@shikijs/langs-precompiled/c'),
  cpp: () => import('@shikijs/langs-precompiled/cpp'),
  go: () => import('@shikijs/langs-precompiled/go'),
  rust: () => import('@shikijs/langs-precompiled/rust'),
  kotlin: () => import('@shikijs/langs-precompiled/kotlin'),
  swift: () => import('@shikijs/langs-precompiled/swift'),
  ruby: () => import('@shikijs/langs-precompiled/ruby'),
  sql: () => import('@shikijs/langs-precompiled/sql'),
  html: () => import('@shikijs/langs-precompiled/html'),
  css: () => import('@shikijs/langs-precompiled/css'),
  json: () => import('@shikijs/langs-precompiled/json'),
  bash: () => import('@shikijs/langs-precompiled/bash'),
  yaml: () => import('@shikijs/langs-precompiled/yaml'),
  markdown: () => import('@shikijs/langs-precompiled/markdown'),
}

const THEMES = {
  'github-dark-default': () => import('@shikijs/themes/github-dark-default'),
  'github-light-default': () => import('@shikijs/themes/github-light-default'),
  'one-dark-pro': () => import('@shikijs/themes/one-dark-pro'),
  dracula: () => import('@shikijs/themes/dracula'),
  nord: () => import('@shikijs/themes/nord'),
  'tokyo-night': () => import('@shikijs/themes/tokyo-night'),
}

let core: Promise<HighlighterCore> | undefined
const loaded = new Set<string>()

export async function highlight(code: string, lang: Lang, theme: ThemeId): Promise<Token[][]> {
  core ??= createHighlighterCore({ langs: [], themes: [], engine: createJavaScriptRawEngine() })
  const shiki = await core
  if (!loaded.has(lang) || !loaded.has(theme)) {
    await Promise.all([shiki.loadLanguage(LANGS[lang]), shiki.loadTheme(THEMES[theme])])
    loaded.add(lang).add(theme)
  }
  return shiki
    .codeToTokensBase(code, { lang, theme })
    .map((line) => line.map(({ content, color }) => ({ text: content, color: color ?? THEME_INFO[theme][2] })))
}
