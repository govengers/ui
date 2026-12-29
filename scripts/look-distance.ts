// How far apart are two looks? A look that only changes colours leaves every box where it was. This
// opens the starter application in each look, takes what can be seen on the first screen of every
// page (texts, filled or framed boxes, rules), and prints for each pair of looks the share that has
// no counterpart of the same kind at the same place in the same size.
//
//   bun scripts/look-distance.ts neutral ledger slate     every pair of these; without names, of all looks
//
// All looks are measured in one typeface: letters of another width move every text and would make any
// two looks differ, whatever their structure. The run fails when a pair stays under `--least` (34 %).
// Places alone deceive: two start pages with the same blocks in the same order are one page to the eye,
// also when every box is some pixels elsewhere. So for the start page it also says how much of it is read
// in the same order (`reading`), without the navigation. That fails nothing, because it does not see a
// photograph or a second pane: it names the pairs to lay side by side and look at.
import type { Browser } from '@playwright/test'
import { knownLooks, stayed } from './look'
import { launchBrowser, withDemoServer } from './demo-browser'

export interface Box { kind: 'text' | 'box' | 'rule'; x: number; y: number; width: number; height: number; /** What a text says, unless it is one of the navigation. */ says?: string | undefined }

const screens = { start: '', list: 'customers', record: 'customers/cus-002', orders: 'orders', settings: 'settings', 'sign-in': 'login' } as const
type Screen = keyof typeof screens
/** A page that came. The one that says there is none has a name, too, and its few boxes would pass for a look of its own. */
const arrived = '[data-page]:not([data-page="missing"])'

/** Runs in the page: what is drawn on the screen, by kind. */
function drawn(): Box[] {
  const out: Box[] = []
  const add = (kind: Box['kind'], rect: DOMRect, says?: string): void => {
    if (rect.width < 1 || rect.height < 1 || rect.bottom <= 0 || rect.right <= 0 || rect.top >= innerHeight || rect.left >= innerWidth) return
    out.push({ kind, x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height), says })
  }
  const clear = (colour: string): boolean => colour === 'transparent' || /[,/]\s*0\)$/.test(colour)
  for (const element of document.body.querySelectorAll('*')) {
    if (element.parentElement?.closest('svg') || !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      add('text', range.getBoundingClientRect(), element.closest('main') ? node.textContent!.trim() : undefined)
    }
    const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).filter(side => Number.parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none' && !clear(style[`border${side}Color`])).length
    if (/^(svg|img|input|select|textarea|canvas)$/.test(element.localName) || !clear(style.backgroundColor) || style.backgroundImage !== 'none' || style.boxShadow !== 'none' || sides === 4) add('box', rect)
    else if (sides > 0) add('rule', rect)
  }
  return out
}

/** The share of the boxes of two screens that have no counterpart in the other, 0 to 1. Each box is matched once, and as many as can be, in whatever order they come. */
export function distance(a: readonly Box[], b: readonly Box[], tolerance = 4): number {
  if (a.length + b.length === 0) return 0
  const alike = a.map(box => b.flatMap((other, place) => (other.kind !== box.kind || (['x', 'y', 'width', 'height'] as const).some(side => Math.abs(other[side] - box[side]) > tolerance) ? [] : [place])))
  /** Which of `a` has each of `b`. */
  const taken = new Map<number, number>()
  // One that finds its counterpart taken takes it, if whoever has it finds another one.
  const match = (box: number, tried: Set<number>): boolean => alike[box]!.some(place => {
    if (tried.has(place)) return false
    tried.add(place)
    const holder = taken.get(place)
    if (holder !== undefined && !match(holder, tried)) return false
    taken.set(place, box)
    return true
  })
  a.forEach((_, box) => match(box, new Set()))
  return 1 - (2 * taken.size) / (a.length + b.length)
}

/** The share of what two pages say that is not said in the same order: 0 for the same blocks one after the other, wherever they stand. */
export function reading(a: readonly Box[], b: readonly Box[]): number {
  const words = (boxes: readonly Box[]): string[] => boxes.flatMap(({ says }) => (says === undefined ? [] : [says]))
  const [one, other] = [words(a), words(b)]
  if (one.length + other.length === 0) return 0
  // The longest run of texts both have in the same order.
  let row = new Array<number>(other.length + 1).fill(0)
  for (const text of one) {
    const next = [0]
    for (const [at, against] of other.entries()) next.push(text === against ? row[at]! + 1 : Math.max(row[at + 1]!, next[at]!))
    row = next
  }
  return 1 - (2 * row.at(-1)!) / (one.length + other.length)
}

/** Where the starter application lives: one address with the look as a parameter (`bare`: without the site's bar and its frame), before that one address per look. */
const addresses = [(look: string, path: string) => `app/starter/${path}?look=${look}&bare=1`, (look: string, path: string) => `app/${look}/${path}`]
type Address = (typeof addresses)[number]

async function starter(browser: Browser, base: string): Promise<Address> {
  const page = await browser.newPage()
  try {
    for (const address of addresses) {
      await page.goto(`${base}/${address('neutral', '')}`, { waitUntil: 'load', timeout: 20000 })
      if (await page.locator(arrived).first().waitFor({ timeout: 5000 }).then(() => true, () => false)) return address
    }
  } finally { await page.close() }
  throw new Error(`no starter application at ${addresses.map(address => address('neutral', '')).join(' or ')}`)
}

async function measure(browser: Browser, address: Address, base: string, look: string): Promise<Map<Screen, Box[]>> {
  const out = new Map<Screen, Box[]>()
  await Promise.all((Object.keys(screens) as Screen[]).map(async screen => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      const asked = `${base}/${address(look, screens[screen])}`
      await page.goto(asked, { waitUntil: 'load', timeout: 20000 })
      await page.locator(arrived).first().waitFor({ timeout: 20000 }).catch(() => { throw new Error(`${look}: ${screen} did not come: ${page.url()}`) })
      await page.addStyleTag({ content: '* { font-family: "Liberation Sans", Arial, sans-serif !important; letter-spacing: normal !important; }' })
      await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
      await page.waitForTimeout(500)
      // A record that is gone leads to its list, which has a name as well: what is drawn there is no record.
      if (!stayed(page.url(), asked)) throw new Error(`${look}: ${screen} went on to ${page.url()}`)
      out.set(screen, await page.evaluate(drawn))
    } finally {
      await context.close()
    }
  }))
  return out
}

const percent = (share: number): string => `${Math.round(share * 100)} %`

async function run(base: string, looks: readonly string[], least: number): Promise<boolean> {
  const browser = await launchBrowser()
  const measured = new Map<string, Map<Screen, Box[]>>()
  try {
    const address = await starter(browser, base)
    for (let start = 0; start < looks.length; start += 2) await Promise.all(looks.slice(start, start + 2).map(async look => measured.set(look, await measure(browser, address, base, look))))
  } finally {
    await browser.close()
  }
  const pairs = looks.flatMap((a, index) => looks.slice(index + 1).map(b => {
    const parts = (Object.keys(screens) as Screen[]).map(screen => ({ screen, share: distance(measured.get(a)!.get(screen)!, measured.get(b)!.get(screen)!) }))
    return { a, b, parts, order: reading(measured.get(a)!.get('start')!, measured.get(b)!.get('start')!), share: parts.reduce((sum, { share }) => sum + share, 0) / parts.length }
  })).sort((one, other) => one.share - other.share)
  console.log(`share of what is drawn on the first screen (1280 by 900) that is not at the same place in the same size, in one typeface; at least ${percent(least)}`)
  for (const { a, b, parts, share } of pairs) console.log(`${percent(share).padStart(5)}  ${`${a} ${b}`.padEnd(18)} ${parts.map(({ screen, share }) => `${screen} ${Math.round(share * 100)}`).join(', ')}${share < least ? '  TOO ALIKE' : ''}`)
  console.log(`\nthe start page: share of what it says that is not said in the same order; lay those under ${percent(least)} side by side and look`)
  for (const { a, b, order } of [...pairs].sort((one, other) => one.order - other.order)) console.log(`${percent(order).padStart(5)}  ${a} ${b}${order < least ? '  LOOK' : ''}`)
  return pairs.every(({ share }) => share >= least)
}

if (import.meta.main) {
  const flag = (name: string): string | undefined => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + 3)
  try {
    const named = process.argv.slice(2).filter(argument => !argument.startsWith('--'))
    const unknown = named.filter(look => !knownLooks().includes(look))
    if (unknown.length > 0 || named.length === 1) throw new Error(`name two looks or more of ${knownLooks().join(', ')}, or none for all${unknown.length > 0 ? `; there is no ${unknown.join(', ')}` : ''}`)
    const base = flag('base')?.replace(/\/$/, '')
    const go = (address: string): Promise<boolean> => run(address, named.length > 0 ? named : knownLooks(), Number(flag('least') ?? 34) / 100)
    process.exit(await (base ? go(base) : withDemoServer(go)) ? 0 : 1)
  } catch (error) {
    console.error((error as Error).message)
    process.exit(2)
  }
}
