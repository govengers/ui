// Reads a website as a browser paints it: `bun scripts/brand/extract.ts <name> <url> [url...]`.
// Writes brands/<name>/brand.json (a draft), evidence.json and screenshots at 1440 and 390 px.
// It only opens the pages it is given and reads computed styles: no form, no click, no download.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchBrowser } from '../demo-browser'
import { candidates, draft, type Seen } from './measure'

const root = join(import.meta.dir, '..', '..')

/** Runs in the page. Everything it needs is inside: Playwright sends it as text. */
function look(): Seen {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  /** Any CSS colour (oklch and color() too) as #rrggbb; undefined when it is not opaque. */
  const hex = (colour: string): string | undefined => {
    canvas.clearRect(0, 0, 1, 1)
    canvas.fillStyle = '#000'
    canvas.fillStyle = colour
    canvas.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data
    return a! < 230 ? undefined : `#${[r, g, b].map(v => v!.toString(16).padStart(2, '0')).join('')}`
  }
  const seen: Seen = { grounds: [], texts: [], buttons: [], links: [], marks: [], headers: [], headings: [], bodies: [], controls: [], cards: [], variables: {} }
  const tally = new Map<string, number>()
  const inks = new Map<string, number>()
  const bodies = new Map<string, number>()
  const count = (map: Map<string, number>, key: string | undefined, by: number): void => { if (key) map.set(key, (map.get(key) ?? 0) + by) }
  // Consent layers carry their vendor's look, not the brand's.
  const consent = '[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="usercentrics" i], [id*="onetrust" i], [id*="cybot" i]'
  const elements = [...document.body.querySelectorAll<HTMLElement>('*')].slice(0, 6000)
  count(tally, hex(getComputedStyle(document.body).backgroundColor) ?? hex(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffff', innerWidth * document.documentElement.scrollHeight * 0.5)
  for (const element of elements) {
    if (element.closest(consent)) continue
    const box = element.getBoundingClientRect()
    if (box.width < 2 || box.height < 2) continue
    const style = getComputedStyle(element)
    if (style.visibility === 'hidden' || Number(style.opacity) < 0.1) continue
    const ground = hex(style.backgroundColor)
    if (ground) count(tally, ground, box.width * box.height)
    const own = [...element.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent!.trim()).join('')
    if (own) {
      const size = own.length * parseFloat(style.fontSize)
      if (/^H[1-3]$/.test(element.tagName)) seen.headings.push({ stack: style.fontFamily, weight: Number(style.fontWeight), size: parseFloat(style.fontSize) })
      else { count(inks, hex(style.color), size); count(bodies, style.fontFamily, size) }
    }
    const radius = parseFloat(style.borderTopLeftRadius) || 0
    const px = style.borderTopLeftRadius.endsWith('%') ? (radius / 100) * box.height : radius
    const buttonish = element.matches('button, [role="button"], input[type="submit"], a[class*="btn" i], a[class*="button" i], a[class*="cta" i]')
    if (buttonish) {
      if (ground && box.height >= 24 && box.height <= 90 && box.width >= 50 && box.width <= 600 && (element.textContent!.trim() || (element as HTMLInputElement).value)) seen.buttons.push({ hex: ground, text: hex(style.color) ?? '', radius: px, height: box.height, label: element.textContent!.trim().slice(0, 40) })
    } else if (element.matches('main a, article a, p a, li a')) { const colour = hex(style.color); if (colour) seen.links.push(colour) }
    if (element.matches('input:not([type="submit"], [type="checkbox"], [type="radio"], [type="hidden"]), select, textarea')) seen.controls.push(px)
    const line = parseFloat(style.borderTopWidth) || 0
    const area = box.width * box.height
    if (!buttonish && area > 20000 && area < 400000 && box.width < innerWidth * 0.8 && (px > 0 || style.boxShadow !== 'none' || line > 0) && !element.matches('img, video, svg, input, header, nav, footer')) seen.cards.push({ radius: px, shadow: style.boxShadow !== 'none', line })
  }
  // The header: the first opaque ground from the element at the top middle outwards.
  for (let element = document.querySelector<HTMLElement>('header, [role="banner"], nav'); element; element = element.parentElement) {
    const ground = hex(getComputedStyle(element).backgroundColor)
    if (ground) { seen.headers.push(ground); break }
  }
  for (const shape of document.querySelectorAll('header svg, header svg *, a[class*="logo" i] svg *, [class*="logo" i] svg *')) {
    const colour = hex(getComputedStyle(shape).fill)
    if (colour && getComputedStyle(shape).fill !== 'none') seen.marks.push(colour)
  }
  seen.marks = [...new Set(seen.marks)]
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try { rules = sheet.cssRules } catch { continue } // another origin's sheet is closed to scripts
    for (const rule of rules) {
      if (!(rule instanceof CSSStyleRule) || !/:root|html|body/.test(rule.selectorText)) continue
      for (const name of rule.style) {
        const value = name.startsWith('--') ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : ''
        const colour = value && CSS.supports('color', value) ? hex(value) : undefined
        if (colour) seen.variables[name] = colour
      }
    }
  }
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content
  const themeHex = theme && CSS.supports('color', theme) ? hex(theme) : undefined
  if (themeHex) seen.variables['theme-color brand'] = themeHex
  seen.grounds = [...tally].map(([colour, area]) => ({ hex: colour, area: Math.round(area) })).sort((a, b) => b.area - a.area).slice(0, 24)
  seen.texts = [...inks].map(([colour, size]) => ({ hex: colour, size: Math.round(size) })).sort((a, b) => b.size - a.size).slice(0, 16)
  seen.bodies = [...bodies].map(([stack, size]) => ({ stack, size: Math.round(size) })).sort((a, b) => b.size - a.size).slice(0, 6)
  return seen
}

function merge(pages: readonly Seen[]): Seen {
  const [first, ...rest] = pages
  return rest.reduce<Seen>((all, page) => ({
    grounds: [...all.grounds, ...page.grounds], texts: [...all.texts, ...page.texts], buttons: [...all.buttons, ...page.buttons], links: [...all.links, ...page.links],
    marks: [...new Set([...all.marks, ...page.marks])], headers: [...new Set([...all.headers, ...page.headers])], headings: [...all.headings, ...page.headings], bodies: [...all.bodies, ...page.bodies],
    controls: [...all.controls, ...page.controls], cards: [...all.cards, ...page.cards], variables: { ...all.variables, ...page.variables },
  }), first!)
}

/** Opens the pages one after another and reads them; screenshots go to `out` when it is given. */
export async function extract(urls: readonly string[], out?: string): Promise<Seen> {
  const browser = await launchBrowser()
  try {
    const pages: Seen[] = []
    for (const [index, url] of urls.entries()) {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: 'light', reducedMotion: 'reduce', acceptDownloads: false })
        const page = await context.newPage()
        const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
        if (response && !response.ok()) throw new Error(`${url} answered ${response.status()}: nothing was read. Open it yourself and work from screenshots (workbooks/derive-brand, 01-sources).`)
        await page.waitForTimeout(1500)
        if (out) await page.screenshot({ path: join(out, `page${index + 1}-${width}.png`), fullPage: width === 1440, clip: width === 1440 ? { x: 0, y: 0, width, height: Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 5000) } : undefined } as Parameters<typeof page.screenshot>[0])
        if (width === 1440) pages.push(await page.evaluate(look))
        await context.close()
      }
    }
    return merge(pages)
  } finally {
    await browser.close()
  }
}

if (import.meta.main) {
  const [name, ...urls] = process.argv.slice(2)
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name) || urls.length === 0 || urls.some(url => !/^(https?|file):\/\//.test(url))) {
    console.error('usage: bun scripts/brand/extract.ts <name> <url> [url...]   (name: a slug; url: http, https or file)')
    process.exit(2)
  }
  const out = join(root, 'brands', name)
  mkdirSync(out, { recursive: true })
  try {
    const seen = await extract(urls, out)
    const sheet = draft(name, urls[0]!, seen)
    sheet.sources = urls.map(url => `${url.startsWith('file:') ? url.split('/').pop() : url} (${new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })})`)
    writeFileSync(join(out, 'evidence.json'), `${JSON.stringify({ candidates: candidates(seen), ...seen, links: [...new Set(seen.links)] }, null, 2)}\n`)
    // A corrected sheet is work: a second run never overwrites it.
    const file = existsSync(join(out, 'brand.json')) ? 'brand.draft.json' : 'brand.json'
    writeFileSync(join(out, file), `${JSON.stringify(sheet, null, 2)}\n`)
    console.log('colours, strongest first:')
    for (const { hex, weight, seen: where } of candidates(seen).slice(0, 8)) console.log(`  ${hex}  ${String(weight).padStart(5)}  ${where.join(', ')}`)
    console.log(`wrote brands/${name}/${file} (a draft: look at the screenshots and correct the roles), evidence.json, page*.png`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
