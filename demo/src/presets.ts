// Switches the style preset by letting one <link> at a time apply (D45), with the faces of that look,
// and theme and density by attribute on <html> (D37, D38). The site keeps the choice in localStorage;
// a sample application and the bar around it take theirs from the address and leave the site's alone.
import { ref, watchEffect } from 'vue'
import { useTheme, type Theme } from '../../ui/theme'
import type { Look } from './looks'
import { sampleOf } from './samples'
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
const entry = place.kind === 'site' ? undefined : sampleOf(place.id)

export const known = (name: string | null | undefined): name is string => !!name && presets.includes(name)
/** The first of these that is one of `all`. */
const pick = <Value extends string>(all: readonly Value[], ...values: (string | null | undefined)[]): Value => (values.find(value => all.includes(value as Value)) as Value | undefined) ?? all[0]!
const stored = (key: string): string | null => localStorage.getItem(`demo.${key}`)
const asked = place.settings
const themes: readonly Theme[] = ['auto', 'light', 'dark']
const densities: readonly Density[] = ['comfortable', 'compact']

/** The look on screen. The bar around a sample is the site's own and stays neutral. */
export const preset = ref(place.kind === 'frame' ? 'neutral' : pick(presets, asked.look, ...(place.kind === 'sample' ? [entry?.look] : [stored('preset')])))
/** One theme for the switches of the site and of the pieces (ui/theme.ts), which else would each keep their own. */
export const { theme } = useTheme()
theme.value = pick(themes, asked.theme, entry?.theme, stored('theme'))
export const density = ref(place.kind === 'frame' ? 'compact' : pick(densities, asked.density, ...(place.kind === 'sample' ? [entry?.density] : [stored('density')])))

// Only the faces of the look on screen are fetched: ui/fonts/<look>.css and the files it names.
const fontUrls = import.meta.glob<string>('../../ui/fonts/*.css', { query: '?url', import: 'default', eager: true })
const fontsOf = (name: string): string | undefined => fontUrls[`../../ui/fonts/${brandLooks.find(look => look.preset === name)?.fonts ?? name}.css`]

const links = new Map<string, Promise<HTMLLinkElement>>()
/** A stylesheet added once, switched off until it has loaded, so nothing on the page changes before. */
function sheet(href: string, media: string): Promise<HTMLLinkElement> {
  const known = links.get(href)
  if (known) return known
  const loaded = new Promise<HTMLLinkElement>(resolve => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    // A media that never matches still loads the file; `disabled` would not.
    link.media = media
    link.onload = link.onerror = () => resolve(link)
    document.head.append(link)
  })
  links.set(href, loaded)
  return loaded
}

/** The faces a fonts file names, their Latin part in memory: `document.fonts.load` picks the file by the text. */
async function faces(name: string): Promise<void> {
  const href = fontsOf(name)
  if (!href) return
  const rules = [...(await sheet(href, 'all')).sheet?.cssRules ?? []].filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule)
  const wanted = new Set(rules.map(rule => rule.style.fontFamily).filter(family => !family.includes('Fallback')))
  await Promise.all([...wanted].map(family => document.fonts.load(`1em ${family}`, 'Aa0').catch(() => [])))
}

const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))
let shown: HTMLLinkElement | undefined
let turn = 0
/** Brings a look on in one step, colours, shapes and faces together: the old one stays until the new one is here, a second at most. */
async function show(name: string): Promise<void> {
  const mine = ++turn
  const [link] = await Promise.all([sheet(presetUrls[Object.keys(presetUrls).find(path => nameOf(path) === name)!]!, 'not all'), Promise.race([faces(name), wait(1000)])])
  if (mine !== turn) return
  link.media = 'all'
  if (shown && shown !== link) shown.media = 'not all'
  shown = link
}

/** The first look is there: main.ts mounts the page then, so nobody sees it in another one first. */
export let ready: Promise<void> = Promise.resolve()
watchEffect(() => {
  ready = show(preset.value)
  if (place.kind === 'site') localStorage.setItem('demo.preset', preset.value)
})
watchEffect(() => {
  if (place.kind === 'site') localStorage.setItem('demo.theme', theme.value)
})
watchEffect(() => {
  const root = document.documentElement
  if (density.value === 'comfortable') root.removeAttribute('data-density')
  else root.setAttribute('data-density', density.value)
  if (place.kind === 'site') localStorage.setItem('demo.density', density.value)
})
// A thumbnail is a document of its own: without a theme in its address it follows the one chosen outside.
window.addEventListener('storage', event => {
  if (event.key === 'demo.theme' && event.newValue && place.kind === 'sample' && !asked.theme && !entry?.theme) theme.value = pick(themes, event.newValue)
})
