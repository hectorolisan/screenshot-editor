// Writes `vertical/`, the same film at 1080x1920. The page and trailer.js lay it out by `data-resolution`.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const to = new URL('vertical/', root)
rmSync(to, { recursive: true, force: true })
for (const f of ['assets', 'scripts/trailer.js', 'hyperframes.json', 'meta.json'])
  cpSync(new URL(f, root), new URL(f, to), { recursive: true })

let page = readFileSync(new URL('index.html', root), 'utf8')
for (const [a, b] of [
  ['data-resolution="landscape"', 'data-resolution="portrait"'],
  ['width=1920, height=1080', 'width=1080, height=1920'],
  ['data-width="1920" data-height="1080"', 'data-width="1080" data-height="1920"'],
]) {
  if (page.split(a).length !== 2) throw new Error(`expected once in index.html: ${a}`)
  page = page.replace(a, b)
}
writeFileSync(new URL('index.html', to), page)
