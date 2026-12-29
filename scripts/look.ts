// Look at pages the way a user sees them, from the command line: one picture per page, width, theme
// and look, and one line each with what a picture hides. For reviews by people and agents; CI does
// not run it. The checks are weak against an eye: open every picture.
//
//   bun scripts/look.ts ui/Button pages/Dashboard --widths=1280,390 --themes=light,dark --looks=neutral,ledger
//
// Paths are the routes of the demo; `ui/Button` is the demo of the piece alone and
// `app/erp/orders` the application alone (?bare=1), with --site the page of the piece and the site's bar around the application. The run fails (exit 1) when a picture is not of the page that was
// asked for: an unknown route, look or element, an empty or a "not found" page, a script that threw.
// Everything else it finds stands in the page's line; the first line says what was checked at all.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Browser, Page } from '@playwright/test'
import { inspect, type Inspection } from './look-inspect'
import { launchBrowser, stillStyle, withDemoServer } from './demo-browser'

const root = join(import.meta.dir, '..')

export interface Shot { path: string; width: number; theme: string; look: string }
export interface Seen extends Shot, Partial<Omit<Inspection, 'missing'>> {
  file: string
  /** Errors on the console, Vue's warnings and failed requests. */
  errors: string[]
  /** Font files that did not load. */
  fonts: string[]
  /** A system face that stands in for the one the look asks for. */
  standIns: string[]
  /** What about the picture is not as asked for. */
  notes: string[]
  failed?: string
}

/** Flag, default, what it does; `''` as the default of a switch. */
const flags = {
  widths: ['1280', 'screen widths; under 640 a phone with touch'],
  themes: ['light', 'light, dark'],
  looks: ['neutral', 'names of ui/presets, or of brands/'],
  density: ['', 'comfortable or compact; without it the page has its own'],
  locale: ['en', 'or de'],
  base: ['', 'a running server; without it one is started and stopped'],
  out: [join(root, 'test-results', 'look'), 'folder for the pictures'],
  full: ['', 'the whole page instead of the screen'],
  only: ['', 'one element, by CSS'],
  press: ['', 'press this element first, by CSS (opens a menu, a dialog)'],
  hover: ['', 'put the pointer on this element, by CSS'],
  do: ['', 'JavaScript to run in the page first'],
  wait: ['300', 'milliseconds after the page and its fonts are there'],
  motion: ['', 'keep animations and transitions'],
  'missing-ok': ['', 'an empty or "not found" page is what is wanted'],
  parallel: ['4', 'pages at the same time'],
  site: ['', 'with what the site puts around it: the page of a piece, the bar over an application; without it the demo or the application alone'],
  json: ['', 'print JSON'],
} as const
type Flag = keyof typeof flags
const switches: readonly Flag[] = ['full', 'motion', 'missing-ok', 'site', 'json']

export type Options = Record<Flag, string>

/** Paths and flags of a command line; a flag it does not know is an error, not a silent default. */
export function parse(argv: readonly string[]): { paths: string[]; options: Options } {
  const options = Object.fromEntries(Object.entries(flags).map(([name, [value]]) => [name, value])) as Options
  const paths: string[] = []
  for (const argument of argv) {
    const match = /^--([a-z-]+)(?:=([\s\S]*))?$/.exec(argument)
    if (!match) { paths.push(argument); continue }
    const name = match[1] as Flag
    if (!(name in flags)) throw new Error(`unknown flag --${name}; there are ${Object.keys(flags).map(known => `--${known}`).join(' ')}`)
    if (match[2] === undefined && !switches.includes(name)) throw new Error(`--${name} needs a value: --${name}=... (${flags[name][1]})`)
    options[name] = match[2] ?? 'yes'
  }
  if (paths.length === 0) throw new Error(`which page? just look ui/Button pages/Dashboard\n${Object.entries(flags).map(([name, [value, what]]) => `  --${name.padEnd(11)} ${what}${value && !value.includes('/') ? ` (${value})` : ''}`).join('\n')}`)
  return { paths, options }
}

/** The names `--looks` may take. */
export function knownLooks(): string[] {
  const presets = readdirSync(join(root, 'ui', 'presets')).filter(file => file.endsWith('.css')).map(file => file.slice(0, -4))
  const brands = existsSync(join(root, 'brands')) ? readdirSync(join(root, 'brands')).filter(name => existsSync(join(root, 'brands', name, 'preset.css'))) : []
  return [...presets, ...brands].sort()
}

/** Every combination, in the order the flags name them. A page whose address names its look (`app/ledger/`, `?look=`) or its theme is taken in that one only: it would be the same picture under another name. */
export function plan(paths: readonly string[], widths: readonly number[], themes: readonly string[], looks: readonly string[], known: readonly string[] = []): Shot[] {
  return paths.flatMap(raw => {
    const path = raw.replace(/^\/+/, '')
    const said = new URL(path, 'http://page').searchParams
    // The page would take the usual one instead, and the picture would have the name of another.
    const settings: [string, readonly string[]][] = [['look', known], ['theme', ['auto', 'light', 'dark']], ['density', ['comfortable', 'compact']]]
    for (const [key, all] of settings) if (said.has(key) && all.length > 0 && !all.includes(said.get(key)!)) throw new Error(`${path}: no ${key} named ${said.get(key)}; there are ${all.join(', ')}`)
    const own = known.find(look => look === (said.get('look') ?? /^app\/([^/?#]+)/.exec(path)?.[1]))
    // `auto` follows the screen, and the screen is what `--themes` sets.
    const lit = ['light', 'dark'].filter(theme => theme === said.get('theme'))
    return (own ? [own] : looks).flatMap(look => (lit.length > 0 ? lit : themes).flatMap(theme => widths.map(width => ({ path, width, theme, look }))))
  })
}

export function fileName({ path, width, theme, look }: Shot, { density = '', locale = '', press = '', hover = '', only = '' }: Partial<Options> = {}): string {
  const safe = (text: string): string => text.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '')
  // A menu that was opened is another picture than the page before it: it does not take its place.
  const more = [density === 'compact' ? density : '', locale === 'en' ? '' : locale, ...[press && `press-${safe(press)}`, hover && `hover-${safe(hover)}`, safe(only)].map(text => text.slice(0, 40))].filter(Boolean)
  return `${[safe(path || 'home'), look, theme, ...more, width].join('.')}.png`
}

/** The address of a shot: look, theme and density stand in it too, for pages that read them there. A piece is its demo and an application its views, with nothing around it.
 *  An application has a look, a theme and a density of its own, which come before what the browser keeps: so there all that was asked for is named, the usual, too. */
export function address(base: string, { path, look, theme }: Shot, density: string, site = false): string {
  const url = new URL(path, `${base}/`)
  const application = /^app\/./.test(path)
  if (!site && /^(ui|pages|app)\/./.test(path) && !url.searchParams.has('bare')) url.searchParams.set('bare', '1')
  for (const [key, value, usual] of [['look', look, 'neutral'], ['theme', theme, 'light'], ['density', density, 'comfortable']] as const) {
    if (value !== '' && (value !== usual || application) && !url.searchParams.has(key)) url.searchParams.set(key, value)
  }
  return url.href
}

const checked = 'script errors, sideways scroll, content cut by a parent or outside the screen, text cut with an ellipsis, text under 12 px, words of a Button on three lines, fonts'

/** One line for a page: what was found, or that nothing was, among the things that were checked. */
export function report({ file, failed, errors = [], overflow = 0, wide = [], cut = [], ellipsis = [], small = [], squeezed = [], fonts, frames = 0, notes }: Seen): string {
  if (failed) return `${file}  FAILED ${failed}`
  const found = [
    errors.length > 0 && `${errors.length} errors: ${[...new Set(errors)].slice(0, 2).join(' | ')}`,
    overflow > 0 && `scrolls sideways by ${overflow} px: ${wide.join(', ')}`,
    ...cut.slice(0, 4).map(({ by, side, px, count, what }) => `${by === 'the screen' ? `${count} outside the screen, ${side}` : `${count} cut by ${by}, ${side}`}, up to ${px} px: ${what.join(', ')}`),
    cut.length > 4 && `${cut.length - 4} more places that cut`,
    ellipsis.length > 0 && `text cut: ${ellipsis.join(' | ')}`,
    small.length > 0 && `under 12 px: ${small.join(', ')}`,
    squeezed.length > 0 && `a Button's words on three lines or more: ${squeezed.join(', ')}`,
    ...fonts,
  ].filter(text => typeof text === 'string')
  return [file, found.length > 0 ? found.join('; ') : 'nothing found', ...(frames > 0 ? [`${frames} frame${frames > 1 ? 's' : ''} not looked into`] : []), ...notes].join('  ')
}

/** One line per look whose own face this browser does not have. */
export function standIns(all: readonly Seen[]): string[] {
  const looks = new Map<string, Set<string>>()
  for (const seen of all) for (const face of seen.standIns) looks.set(seen.look, (looks.get(seen.look) ?? new Set()).add(face))
  return [...looks].map(([look, faces]) => `${look}: do not judge its type here, the browser draws ${[...faces].join(', ')}`)
}

/** Wait until the page has loaded what it wants: scripts, live data, fonts. A page that never rests is taken as it is, and a font that never comes is named (`faces`). */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
  await within(6000, page.evaluate(() => document.fonts.ready.then(() => undefined)), 'fonts').catch(() => {})
}

/** Whether a page is still at the address it was asked for. The door of an application (`app/chat/`) may lead to its first view. */
export const stayed = (page: string, asked: string): boolean => {
  const [got, wanted] = [page, asked].map(address => decodeURI(new URL(address).pathname).replace(/\/$/, ''))
  return got === wanted || (/\/app\/[^/]+$/.test(wanted!) && got!.startsWith(`${wanted}/`))
}

/** Font files that failed, and the face the text is really drawn in where it is not the one the look names. */
async function faces(page: Page): Promise<Pick<Seen, 'fonts' | 'standIns'>> {
  // "<Name> Fallback" is a face of the reader's own system (ui/fonts/): that this browser has none of them is no fault of the page.
  const fonts = await page.evaluate(() => [...document.fonts].filter(font => (font.status === 'error' || font.status === 'loading') && !/ Fallback["']?$/.test(font.family)).map(font => `font ${font.status === 'error' ? 'did not load' : 'is still on its way'}: ${font.family} ${font.weight}`))
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root: { nodeId } } = await cdp.send('DOM.getDocument', { depth: 0 })
    const standIns: string[] = []
    for (const selector of ['h1', 'main']) {
      const node = await cdp.send('DOM.querySelector', { nodeId, selector })
      if (!node.nodeId) continue
      const { fonts: used } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: node.nodeId })
      const drawn = used.sort((a, b) => b.glyphCount - a.glyphCount)[0]
      const asked = await page.evaluate(css => getComputedStyle(document.querySelector(css)!).fontFamily.split(',')[0]!.replace(/["']/g, '').trim(), selector)
      if (drawn && !drawn.isCustomFont && drawn.familyName.toLowerCase() !== asked.toLowerCase()) standIns.push(`${drawn.familyName} for ${asked} (${selector})`)
    }
    return { fonts, standIns }
  } finally {
    await cdp.detach().catch(() => {})
  }
}

/** What `work` gives, or an error once it takes longer: an expression may wait for something that never comes. */
export async function within<T>(ms: number, work: Promise<T>, why: string): Promise<T> {
  let late: ReturnType<typeof setTimeout> | undefined
  // Given up on, it may still fail when its page closes.
  work.catch(() => {})
  try {
    return await Promise.race([work, new Promise<never>((_, refuse) => { late = setTimeout(() => refuse(new Error(why)), ms) })])
  } finally {
    clearTimeout(late)
  }
}

/** Open popovers and dialogs that are not part of the page's flow, the modal ones apart. */
const overlays = (page: Page): Promise<{ open: number; modal: boolean }> => page.evaluate(() => {
  const open = [...document.querySelectorAll('[popover], dialog[open]')].filter(element => element.matches(':popover-open, dialog:modal'))
  return { open: open.length, modal: open.some(element => element.matches('dialog:modal')) }
})

async function picture(page: Page, options: Options, path: string, piece: boolean): Promise<string[]> {
  const before = await overlays(page)
  const { width } = page.viewportSize()!
  const notes: string[] = []
  const only = options.only ? page.locator(options.only).first() : undefined
  if (only && await page.locator(options.only).count() === 0) throw new Error(`no element matches --only=${options.only}`)
  if (only && !await only.isVisible()) throw new Error(`the element --only=${options.only} is there, but not visible`)
  const behind = before.modal && (options.full !== '' || (only !== undefined && !await only.evaluate(element => element.closest('dialog:modal') !== null)))
  if (behind) {
    // A modal belongs to the screen: a longer picture would show it somewhere in the middle of the page.
    notes.push('(the screen only: a modal is open)')
    await page.screenshot({ path })
  } else if (only) {
    await only.screenshot({ path })
  } else if (options.full && (before.open > 0 || width < 640 || piece)) {
    // On a screen as high as the page every anchored panel lies beside its trigger. A phone has to stay
    // one: for a longer picture Chromium drops the touch screen, and the controls shrink to a mouse's size.
    // A piece is measured again when Chromium makes the screen one pixel wide on its way to a longer picture:
    // a row of tabs came out scrolled to its end. A page with a frame as high as the screen keeps its screen.
    await page.setViewportSize({ width, height: Math.min(12000, await page.evaluate(() => document.documentElement.scrollHeight)) })
    await page.waitForTimeout(300)
    await page.screenshot({ path })
  } else {
    await page.screenshot({ path, fullPage: options.full !== '' })
  }
  if ((await overlays(page)).open < before.open) notes.push('(an open overlay closed while the picture was taken)')
  return notes
}

async function take(browser: Browser, base: string, shot: Shot, options: Options): Promise<Seen> {
  const touch = shot.width < 640
  const file = join(resolve(options.out), fileName(shot, options))
  const seen: Seen = { ...shot, file, errors: [], fonts: [], standIns: [], notes: [] }
  // What stands there from an earlier run must not pass for the result of a failed one.
  rmSync(file, { force: true })
  const context = await browser.newContext({ viewport: { width: shot.width, height: touch ? 844 : 900 }, hasTouch: touch, isMobile: touch, colorScheme: shot.theme === 'dark' ? 'dark' : 'light', reducedMotion: options.motion ? 'no-preference' : 'reduce' })
  await context.addInitScript(entries => { for (const [key, value] of entries) localStorage.setItem(`demo.${key}`, value) }, Object.entries({ preset: shot.look, theme: shot.theme, density: options.density, locale: options.locale }).filter(([, value]) => value !== ''))
  /** What a script threw and nobody caught: whatever the picture shows, it is not the page as it is meant. */
  const threw: string[] = []
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    page.on('pageerror', error => threw.push(error.message.split('\n')[0]!.slice(0, 200)))
    page.on('console', message => { if (message.type() === 'error' || /^\[(Vue|intlify)/.test(message.text())) seen.errors.push(message.text().split('\n')[0]!.slice(0, 200)) })
    const response = await page.goto(address(base, shot, options.density, options.site !== ''), { waitUntil: 'load', timeout: 20000 })
    await settle(page)
    if (response && response.status() >= 400) throw new Error(`the server answers ${response.status()}`)
    // geometricPrecision: the Linux browser rounds every glyph to a whole pixel without it, which spoils letter and word spacing.
    // Controls do not inherit it: what is typed would stand 1 px lower than the text beside it.
    await page.addStyleTag({ content: `html, button, input, select, textarea { text-rendering: geometricPrecision; } ${options.motion ? '' : stillStyle}` })
    await page.waitForTimeout(Number(options.wait))
    if (!stayed(page.url(), new URL(shot.path, `${base}/`).href)) throw new Error(`no such page: it went on to ${new URL(page.url()).pathname}`)
    /** Before anything is pressed, and again after it: what empties the page is no picture of it. */
    const look = async (gone: string): Promise<Omit<Inspection, 'missing'>> => {
      const { missing, ...found } = await page.evaluate(inspect)
      if (missing && !options['missing-ok']) throw new Error(`${gone}: ${missing}`)
      return found
    }
    await look('no such page')
    for (const action of ['do', 'press', 'hover'] as const) {
      if (!options[action]) continue
      const target = page.locator(options[action]).first()
      if (action !== 'do' && await target.count() === 0) throw new Error(`no element matches --${action}=${options[action]}`)
      try {
        await (action === 'do' ? within(8000, page.evaluate(options.do), 'it was not done after 8 s') : action === 'press' ? target.click({ timeout: 4000 }) : target.hover({ timeout: 4000 }))
      } catch (error) {
        const reason = /Timeout/.test(String(error)) ? 'the element is hidden, or something lies over it' : String(error).split('\n')[0]!.replace(/^Error: /, '')
        throw new Error(`--${action}: ${reason}`)
      }
      await page.waitForTimeout(600)
    }
    Object.assign(seen, await look('the page was there and is gone'))
    Object.assign(seen, await faces(page))
    seen.notes = await picture(page, options, file, shot.path.replace(/^\//, '').startsWith('ui/'))
    if (threw.length > 0) throw new Error(`a script threw: ${[...new Set(threw)].slice(0, 2).join(' | ')}`)
  } catch (error) {
    seen.failed = String(error).replace(/^Error: /, '').split('\n')[0]!.slice(0, 200)
  } finally {
    await context.close().catch(() => {})
  }
  return seen
}

const list = (value: string): string[] => value.split(',').map(item => item.trim()).filter(Boolean)

/** The screen widths of `--widths`, or an error: a word is no width. */
export function widthsOf(value: string): number[] {
  const wrong = list(value).filter(item => !/^\d+$/.test(item) || Number(item) < 200)
  if (wrong.length > 0) throw new Error(`no width: ${wrong.join(', ')}`)
  return list(value).map(Number)
}

/** The themes of `--themes`, or an error: "drak" would be a light picture under another name. */
export function themesOf(value: string): string[] {
  const wrong = list(value).filter(item => item !== 'light' && item !== 'dark')
  if (wrong.length > 0) throw new Error(`no theme named ${wrong.join(', ')}; there are light, dark`)
  return list(value)
}

async function run(base: string, paths: readonly string[], options: Options): Promise<boolean> {
  const known = knownLooks()
  const unknown = list(options.looks).filter(look => !known.includes(look))
  if (unknown.length > 0) throw new Error(`no look named ${unknown.join(', ')}; there are ${known.join(', ')}`)
  const queue = plan(paths, widthsOf(options.widths), themesOf(options.themes), list(options.looks), known)
  if (queue.length === 0 || !(Number(options.parallel) >= 1)) throw new Error('nothing to look at: --looks, --themes, --widths and --parallel need a value each')
  mkdirSync(resolve(options.out), { recursive: true })
  const browser = await launchBrowser()
  const all: Seen[] = []
  try {
    await Promise.all(Array.from({ length: Number(options.parallel) }, async () => {
      for (let shot = queue.shift(); shot; shot = queue.shift()) all.push(await take(browser, base, shot, options))
    }))
  } finally {
    await browser.close()
  }
  all.sort((a, b) => a.file.localeCompare(b.file))
  if (options.json) console.log(JSON.stringify(all, null, 1))
  else console.log([`checked: ${checked}`, ...all.map(report), ...standIns(all)].join('\n'))
  return all.every(({ failed }) => !failed)
}

if (import.meta.main) {
  try {
    const { paths, options } = parse(process.argv.slice(2))
    const go = (base: string): Promise<boolean> => run(base, paths, options)
    process.exit(await (options.base ? go(options.base.replace(/\/$/, '')) : withDemoServer(go)) ? 0 : 1)
  } catch (error) {
    console.error((error as Error).message)
    process.exit(2)
  }
}
