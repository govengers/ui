// The built site in a browser, before it is published: a page of every kind and every sample has to start. Types, tests
// and links say nothing about it: files that load in the wrong order pass all of them and leave a white page (D207).
//
//   DEMO_BASE=/ui/ bun run build && just opens
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { launchBrowser } from './demo-browser'

const dist = join(import.meta.dir, '../demo/dist')
const documents = readdirSync(dist).filter(name => name.endsWith('.html')).map(name => name.replace(/(index)?\.html$/, ''))
const samples = readdirSync(join(dist, 'app')).map(name => `app/${name.replace(/\.html$/, '')}/?bare=1`)
const pages = [...new Set([...documents, 'ui/Button', 'ui/Table', 'pages/ListPage', 'ui/blocks/AgentDock', 'ui/Button?bare=1', ...samples])]

const server = Bun.spawn(['bun', join(import.meta.dir, 'site/serve.ts'), '0'], { stdout: 'pipe', stderr: 'inherit' })
// However this run ends, cut off by a timeout too, its server ends with it.
process.on('exit', () => server.kill())
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(1))
const { value } = await server.stdout.getReader().read()
const base = new TextDecoder().decode(value).trim()
const browser = await launchBrowser()
const faults: string[] = []
const waiting = [...pages]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let path = waiting.shift(); path !== undefined; path = waiting.shift()) {
    const page = await browser.newPage()
    page.on('pageerror', error => faults.push(`/${path}: ${error.message}`))
    // A page that does not load is a fault like the others, and the rest is still looked at.
    const loaded = await page.goto(`${base}${path}`, { waitUntil: 'load' }).then(() => true, () => { faults.push(`/${path}: not loaded after 30 seconds`); return false })
    if (loaded) await page.locator('h1').first().waitFor({ timeout: 15_000 }).catch(() => faults.push(`/${path}: no heading after 15 seconds`))
    await page.close()
  }
}))
for (const fault of [...new Set(faults)]) console.error(fault)
console.log(`opens: ${pages.length} pages of the built site, ${faults.length === 0 ? 'all start' : 'faults above'}`)
process.exit(faults.length === 0 ? 0 : 1)
