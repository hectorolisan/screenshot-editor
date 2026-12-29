// Takes the pictures of the made-up webs in `shots/`, the ones the film edits. Run: node scripts/shots.mjs
import { execFileSync, execSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// the browser HyperFrames renders with
const CHROME = execSync('pnpm dlx hyperframes@0.10.20 browser path', { encoding: 'utf8' })
  .match(/^.*chrome.*\.?(exe)?$/m)[0]
  .trim()
const temp = mkdtempSync(join(tmpdir(), 'shots-'))
for (const name of ['alisios', 'tajinaste', 'guagua', 'calima']) {
  const png = join(temp, `${name}.png`)
  const page = new URL(`../shots/${name}.html`, import.meta.url).href
  execFileSync(CHROME, [
    '--headless',
    '--hide-scrollbars',
    '--allow-file-access-from-files',
    '--force-device-scale-factor=1.5',
    '--window-size=1600,1000',
    '--virtual-time-budget=2000',
    `--screenshot=${png}`,
    page,
  ])
  const webp = fileURLToPath(new URL(`../assets/shots/${name}.webp`, import.meta.url))
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-quality', '92', webp])
}
rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
