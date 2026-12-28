// A browser for `look`, `screenshots`, `touch-probe` and `look-distance` in a Linux container: the
// same fonts on every machine, and the way out when the font service of macOS hangs every local
// Chromium. Apple's `container` CLI, so macOS on Apple silicon only; elsewhere the scripts use the
// installed Chrome, or any Playwright server named in UI_BROWSER_WS.
//
//   eval "$(just browser)"     starts it, or finds it running, and names it to this shell
//   just browser stop          stops it
import { chromium } from '@playwright/test'
import playwright from '@playwright/test/package.json'

const name = 'govengers-ui-browser'
/** The server must be of the version of the client. */
const image = `mcr.microsoft.com/playwright:v${playwright.version}-noble`

interface Running { id: string; configuration: { image: { reference: string }; publishedPorts: { hostPort: number }[] } }

const say = (text: string): void => console.error(text)

function container(...args: string[]): string {
  const { exitCode, stdout, stderr } = Bun.spawnSync(['container', ...args])
  if (exitCode !== 0) throw new Error(`container ${args[0]}: ${stderr.toString().trim()}`)
  return stdout.toString()
}

function running(): { image: string; port: number } | undefined {
  const found = (JSON.parse(container('ls', '--format', 'json')) as Running[]).find(({ id }) => id === name)
  return found && { image: found.configuration.image.reference, port: found.configuration.publishedPorts[0]!.hostPort }
}

/** A page with text, drawn to the end: the one thing a hanging browser cannot do. */
async function answers(address: string): Promise<boolean> {
  try {
    const browser = await chromium.connect(address, { timeout: 3000 })
    try {
      const page = await browser.newPage()
      await page.setContent('<p>ready</p>')
      await page.screenshot({ timeout: 3000 })
      return true
    } finally {
      await browser.close()
    }
  } catch { return false }
}

async function start(port: number): Promise<string> {
  const known = running()
  if (known && known.image === image) port = known.port
  else {
    if (known) { say(`${known.image} is not the version of this repository, replacing it`); container('stop', name) }
    say(`starting ${image} (the first time it is downloaded, about 1 GB)`)
    container('run', '--detach', '--rm', '--name', name, '--platform', 'linux/arm64', '--publish', `127.0.0.1:${port}:3000`, '--cpus', '4', '--memory', '4G', image, 'npx', '-y', `playwright@${playwright.version}`, 'run-server', '--port', '3000', '--host', '0.0.0.0')
  }
  const address = `ws://127.0.0.1:${port}/`
  for (const until = Date.now() + 60_000; Date.now() < until;) {
    if (await answers(address)) return address
    await Bun.sleep(500)
  }
  throw new Error(`${name} runs, but no browser answers at ${address}: container logs ${name}`)
}

if (import.meta.main) {
  const [verb = 'start', ...rest] = process.argv.slice(2).filter(argument => !argument.startsWith('--'))
  const port = Number(process.argv.find(argument => argument.startsWith('--port='))?.slice(7) ?? 53330)
  try {
    if (process.platform !== 'darwin' || !Bun.which('container')) throw new Error('just browser needs macOS with Apple\'s container CLI (https://github.com/apple/container). Elsewhere name a Playwright server in UI_BROWSER_WS, or leave it out to use Chrome.')
    if (rest.length > 0 || !['start', 'stop'].includes(verb) || !(port > 0 && port < 65536)) throw new Error('just browser [--port=53330], or just browser stop')
    if (verb === 'stop') {
      if (running()) container('stop', name)
      say(`${name} is stopped`)
    } else {
      console.log(`export UI_BROWSER_WS=${await start(port)}`)
      say('stop it with: just browser stop')
    }
    process.exit(0)
  } catch (error) {
    say((error as Error).message)
    process.exit(1)
  }
}
