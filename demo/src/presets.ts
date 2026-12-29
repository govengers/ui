// The look, theme, density and motion of this document. A look is one <link> of ui/presets/ at a
// time (D45) with the faces of ui/fonts/, the rest are attributes on <html> (D37, D38). What a
// document begins with is decided in first.ts; the site remembers what a person chooses, a sample
// application and the bar around it leave that alone and take theirs from the address.
import { computed, nextTick, ref } from 'vue'
import { useTheme } from '../../ui/theme'
import { fadeOver } from './fade'
import { applications, first, type First, type Known } from './first'
import type { Look } from './looks'
import { samples } from './samples'
import { placeOf } from './samples/address'
import type { Density } from './samples/sample'

// brands/ holds looks derived from a brand (scripts/brand); it is not committed, so usually empty.
const presetUrls = import.meta.glob<string>(['../../ui/presets/*.css', '../../brands/*/preset.css'], { query: '?url', import: 'default', eager: true })
/** ui/presets/<name>.css or brands/<name>/preset.css. */
const nameOf = (path: string): string => /\/([^/]+?)(?:\/preset)?\.css$/.exec(path)![1]!

export const presets = Object.keys(presetUrls)
  .map(nameOf)
  .sort((a, b) => (a === 'neutral' ? -1 : b === 'neutral' ? 1 : a.localeCompare(b)))

/** The looks derived from a brand, with their recipes. */
export const brandLooks: readonly Look[] = Object.values(import.meta.glob<Look>('../../brands/*/look.json', { import: 'default', eager: true }))

/** What this document shows. */
export const place = placeOf(location, import.meta.env.BASE_URL)

export const known = (name: string | null | undefined): name is string => !!name && presets.includes(name)

/** What the browser kept, or null, also where it keeps nothing (its getter throws then). */
export function stored(key: string): string | null {
  try { return localStorage.getItem(`demo.${key}`) } catch { return null }
}
export function store(key: string, value: string): void {
  try { localStorage.setItem(`demo.${key}`, value) } catch { /* private mode: it holds for this page */ }
}
/** Kept for the next visit. Only what a person chose: a link somebody sent does not overwrite it. */
function keep(key: string, value: string): void {
  if (place.kind === 'site') store(key, value)
}

const everything: Known = { looks: presets, samples, home: applications(samples).map(sample => sample.id) }
const begin = first(location.pathname.slice(import.meta.env.BASE_URL.length), location.search, stored, everything)

/** One theme, density and motion for the switches of the site and of the pieces (ui/theme.ts), which else would each keep their own. */
export const { theme, density, motion, dark } = useTheme()
theme.value = begin.theme
density.value = begin.density
motion.value = begin.motion
/** Somebody asked for the look on screen. Until then an application brings its own (site/appearance.ts). */
export const chosen = ref(begin.chosen)
export const themeChosen = ref(begin.themeChosen)
export const densityChosen = ref(begin.densityChosen)

// Only the faces of the look on screen are fetched: ui/fonts/<look>.css and the files it names.
const fontUrls = import.meta.glob<string>('../../ui/fonts/*.css', { query: '?url', import: 'default', eager: true })
const fontsOf = (name: string): string | undefined => fontUrls[`../../ui/fonts/${brandLooks.find(look => look.preset === name)?.fonts ?? name}.css`]

const links = new Map<string, Promise<HTMLLinkElement>>()
/** A stylesheet added once, switched off until it has loaded, so nothing on the page changes before. */
function sheet(href: string, media: string): Promise<HTMLLinkElement> {
  const known = links.get(href)
  if (known) return known
  // The head wrote the first look's links before anything was painted (demo/plugins/head.ts).
  const written = [...document.querySelectorAll<HTMLLinkElement>('link[data-first]')].find(link => link.getAttribute('href') === href)
  const loaded = written !== undefined ? Promise.resolve(written) : new Promise<HTMLLinkElement>((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    // A media that never matches still loads the file; `disabled` would not.
    link.media = media
    link.onload = () => resolve(link)
    // Not kept: the next press asks for it again.
    link.onerror = () => { link.remove(); links.delete(href); reject(new Error(`no stylesheet at ${href}`)) }
    document.head.append(link)
  })
  links.set(href, loaded)
  return loaded
}

/** The faces a fonts file names, their Latin part in memory: `document.fonts.load` picks the file by the text. */
async function faces(name: string): Promise<void> {
  const href = fontsOf(name)
  if (!href) return
  const file = await sheet(href, 'all').catch(() => undefined)
  let rules: CSSFontFaceRule[] = []
  // Without its faces a look falls back to a face of the system. The rules of a file that did not come cannot be read.
  try { rules = [...file?.sheet?.cssRules ?? []].filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule) } catch { return }
  const wanted = new Set(rules.map(rule => rule.style.fontFamily).filter(family => !family.includes('Fallback')))
  await Promise.all([...wanted].map(family => document.fonts.load(`1em ${family}`, 'Aa0').catch(() => [])))
}

const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))

/** What a person chose for motion counts more than the system. */
export function still(): boolean {
  return motion.value === 'system' ? matchMedia('(prefers-reduced-motion: reduce)').matches : motion.value === 'reduced'
}

const worn = ref(begin.look)
/** The look that was asked for last. It is worn a moment later, when its files are here. */
export const wanted = ref(begin.look)
/** The look that was asked for and could not be loaded; the one before is still worn. */
export const missed = ref<string>()
let link: HTMLLinkElement | undefined
let turn = 0

/**
 * Brings a look on in one step, colours, shapes, faces and the shell together: the old one stays
 * until the new one is here, a second at most, then the whole document fades over (look-change.css).
 */
async function wear(name: string, fade: boolean): Promise<void> {
  const mine = ++turn
  wanted.value = name
  missed.value = undefined
  const [next] = await Promise.all([sheet(presetUrls[Object.keys(presetUrls).find(path => nameOf(path) === name)!]!, 'not all').catch(() => undefined), Promise.race([faces(name), wait(1000)])])
  if (mine !== turn) return
  if (!next) {
    wanted.value = worn.value
    missed.value = name
    // The next visit does not begin with a look that was never seen.
    if (stored('preset') === name) keep('preset', worn.value)
    return
  }
  const change = async (): Promise<void> => {
    next.media = 'all'
    if (link && link !== next) link.media = 'not all'
    link = next
    worn.value = name
    await nextTick()
  }
  // Pressed again while it fades: the browser ends the running fade and begins the new one.
  if (fade && !still() && 'startViewTransition' in document) fadeOver(change)
  else await change()
}

/** The look on screen. Setting it loads the look first; until then the old one stays. */
export const preset = computed({
  get: () => worn.value,
  set: (name) => { if (name !== wanted.value) void wear(name, true) },
})

/** The first look is there: main.ts mounts the page then, so nobody sees it in another one first. */
export const ready: Promise<void> = wear(begin.look, false)

/** What the person chose on the site, for this page and the next visit. */
export function choose(change: { look?: string; theme?: First['theme']; density?: Density; motion?: First['motion'] }): void {
  if (change.look !== undefined) {
    preset.value = change.look
    chosen.value = true
    keep('preset', change.look)
  }
  if (change.theme !== undefined) { theme.value = change.theme; themeChosen.value = true; keep('theme', change.theme) }
  if (change.density !== undefined) { density.value = change.density; densityChosen.value = true; keep('density', change.density) }
  if (change.motion !== undefined) { motion.value = change.motion; keep('motion', change.motion) }
}

/** As for somebody who chose nothing yet, here and at the next visit; `plain` is how the page looks then. */
export function reset(plain: { look: string; theme: First['theme'] }): void {
  for (const key of ['preset', 'theme', 'density', 'motion']) try { localStorage.removeItem(`demo.${key}`) } catch { /* private mode: nothing is kept */ }
  chosen.value = themeChosen.value = densityChosen.value = false
  preset.value = plain.look
  theme.value = plain.theme
  density.value = 'comfortable'
  motion.value = 'system'
}

// An application in a frame follows the site: its motion always, its theme when neither its address nor its own choice names one.
window.addEventListener('storage', event => {
  if (event.key === 'demo.motion') motion.value = first('', '', stored, everything).motion
  if (event.key === 'demo.theme' && place.kind === 'sample' && !place.settings.theme && !samples.find(sample => sample.id === place.id)?.theme) theme.value = first('', '', stored, everything).theme
})
