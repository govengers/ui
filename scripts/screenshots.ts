// Renders every piece that has a demo in the default preset, light and dark, into screenshots/
// (D15). `--check` only verifies that every such screenshot exists (D46). Uses the system Chrome
// through Playwright, falling back to Playwright's Chromium, against the Vite dev server.
// The demo server, the browser and the demo routes are shared with scripts/touch-probe.ts (D87).

import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Browser } from '@playwright/test'
import { readCards, type Card } from './cards'

const root = join(import.meta.dir, '..')
const out = join(root, 'screenshots')

/** The demo next to the card, if any; a composable has a card and a demo but no .vue. */
export function demoPath(card: Card): string | null {
  const demo = join(root, card.path.replace(/\.md$/, '.demo.vue'))
  return existsSync(demo) ? demo : null
}

export function route(card: Card): string {
  const parts = card.path.split('/')
  // A piece has a folder of its own, a module (ui/place.ts) is a file.
  const dir = parts.slice(0, parts.at(-2) === card.name ? -2 : -1).join('/')
  return `/${dir}/${card.name}`
}

/** Something of a demo that can be seen, not only its name: one that is empty or does not load is none. */
export const drawnDemo = 'article.demo > :not(h1):visible'

/** The cards that have a demo, narrowed to one name by `--only=<Name>`; a name without a demo is an error, not an empty run. */
export function demoCards(argv: string[]): Card[] {
  const only = argv.find(argument => argument.startsWith('--only='))?.slice(7)
  const cards = readCards(root).filter(card => demoPath(card) && (only === undefined || card.name === only))
  if (cards.length === 0) throw new Error(`no demo named "${only}"`)
  return cards
}

export function expectedFiles(cards: Card[]): string[] {
  return cards.filter(demoPath).flatMap(card => ['light', 'dark'].map(scheme => join(out, `${card.name}.${scheme}.png`)))
}

/** Until the server answers with its page; not longer than it lives. */
async function waitFor(url: string, server: ChildProcess, tries = 50): Promise<void> {
  for (let attempt = 0; attempt < tries && server.exitCode === null; attempt += 1) {
    if (await fetch(url, { signal: AbortSignal.timeout(5000) }).then(response => response.ok, () => false)) return
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error(`${url} did not come up${server.exitCode === null ? '' : `: its server ended with ${server.exitCode}`}`)
}

/** Starts the demo's Vite dev server, hands its base URL to `use` and stops it again. */
export async function withDemoServer<T>(use: (base: string) => Promise<T>): Promise<T> {
  // A random port so several runs (parallel maintainers) do not collide; the dev server needs no build.
  // High up, away from the ports people start their own servers on.
  const port = 20000 + Math.floor(Math.random() * 10000)
  const server = spawn('bunx', ['vite', '--config', 'demo/vite.config.ts', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' })
  try {
    await waitFor(`http://localhost:${port}/`, server)
    return await use(`http://localhost:${port}`)
  } finally {
    server.kill()
  }
}

/**
 * A browser for every script here. `UI_BROWSER_WS` names a Playwright server (`just browser`) that is
 * used instead of the machine's own Chrome: the same fonts everywhere, and the way out when the
 * font service of macOS hangs every local Chromium on any page with text.
 */
export async function launchBrowser(): Promise<Browser> {
  const { chromium } = await import('@playwright/test')
  const remote = process.env['UI_BROWSER_WS']
  if (remote) return chromium.connect(remote, { exposeNetwork: '<loopback>', timeout: 20000 })
  return chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
}

/**
 * For every picture without motion. No loading delay, so skeletons and spinners are in it (D86).
 * Their appear animations stop too: the capture restarts them in cells hidden on phones and would
 * catch those placeholders still hidden.
 */
export const stillStyle = ':root { --ui-loading-delay: 0ms; } .ui-skeleton, .ui-skeleton *, .ui-table__loading, .ui-table__loading td { animation: none !important; transition: none !important; }'

async function render(cards: Card[]): Promise<void> {
  mkdirSync(out, { recursive: true })
  await withDemoServer(async base => {
    const browser = await launchBrowser()
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
      for (const card of cards) {
        for (const scheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
          await page.goto(`${base}${route(card)}?bare=1`, { waitUntil: 'networkidle' })
          await page.locator(drawnDemo).first().waitFor()
          await page.addStyleTag({ content: stillStyle })
          await page.locator('article.demo').screenshot({ path: join(out, `${card.name}.${scheme}.png`) })
          console.log(`${card.name}.${scheme}.png`)
        }
      }
    } finally {
      await browser.close()
    }
  })
}

if (import.meta.main) {
  if (process.argv.includes('--check')) {
    const missing = expectedFiles(readCards(root)).filter(file => !existsSync(file))
    if (missing.length > 0) {
      console.error(`missing screenshots (run \`just screenshots\`):\n${missing.map(file => '  ' + file.replace(root + '/', '')).join('\n')}`)
      process.exit(1)
    }
    console.log('every demo has its light and dark screenshot')
  } else {
    await render(demoCards(process.argv))
  }
}
