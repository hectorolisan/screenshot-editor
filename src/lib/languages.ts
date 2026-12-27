// label, dot colour and file extension; grammars load on demand in highlight.ts
export const LANGS = {
  javascript: ['JavaScript', '#F1E05A', 'js'],
  typescript: ['TypeScript', '#3178C6', 'ts'],
  python: ['Python', '#3572A5', 'py'],
  java: ['Java', '#B07219', 'java'],
  csharp: ['C#', '#178600', 'cs'],
  php: ['PHP', '#4F5D95', 'php'],
  c: ['C', '#555555', 'c'],
  cpp: ['C++', '#F34B7D', 'cpp'],
  go: ['Go', '#00ADD8', 'go'],
  rust: ['Rust', '#DEA584', 'rs'],
  kotlin: ['Kotlin', '#A97BFF', 'kt'],
  swift: ['Swift', '#F05138', 'swift'],
  ruby: ['Ruby', '#701516', 'rb'],
  sql: ['SQL', '#E38C00', 'sql'],
  html: ['HTML', '#E34C26', 'html'],
  css: ['CSS', '#663399', 'css'],
  json: ['JSON', '#8A8A8A', 'json'],
  bash: ['Bash', '#89E051', 'sh'],
  yaml: ['YAML', '#CB171E', 'yaml'],
  markdown: ['Markdown', '#083FA1', 'md'],
} as const

// label, editor background, default text, then three token colours for the thumbnail
export const THEMES = {
  'github-dark-default': ['GitHub Dark', '#0D1117', '#F0F6FC', '#FF7B72', '#D2A8FF', '#A5D6FF'],
  'github-light-default': ['GitHub Light', '#FFFFFF', '#1F2328', '#CF222E', '#8250DF', '#0A3069'],
  'one-dark-pro': ['One Dark', '#282C34', '#ABB2BF', '#C678DD', '#61AFEF', '#98C379'],
  dracula: ['Dracula', '#282A36', '#F8F8F2', '#FF79C6', '#50FA7B', '#F1FA8C'],
  nord: ['Nord', '#2E3440', '#D8DEE9', '#81A1C1', '#88C0D0', '#A3BE8C'],
  'tokyo-night': ['Tokyo Night', '#1A1B26', '#A9B1D6', '#BB9AF7', '#7AA2F7', '#9ECE6A'],
} as const

export type Lang = keyof typeof LANGS
export type ThemeId = keyof typeof THEMES
