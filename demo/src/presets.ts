// Switches the style preset by letting one <link> at a time apply (D45), with the faces of that look,
// and theme and density by attribute on <html> (D37, D38). Persisted in localStorage so a reload keeps
// the choice.
import { ref, watchEffect } from 'vue'
import type { Look } from './looks'

// brands/ holds looks derived from a brand (scripts/brand); it is not committed, so usually empty.
const presetUrls = import.meta.glob<string>(['../../ui/presets/*.css', '../../brands/*/preset.css'], { query: '?url', import: 'default', eager: true })
/** ui/presets/<name>.css or brands/<name>/preset.css. */
const nameOf = (path: string): string => /\/([^/]+?)(?:\/preset)?\.css$/.exec(path)![1]!

export const presets = Object.keys(presetUrls)
  .map(nameOf)
  .sort((a, b) => (a === 'neutral' ? -1 : b === 'neutral' ? 1 : a.localeCompare(b)))

/** The looks derived from a brand, with their recipes. */
export const brandLooks: readonly Look[] = Object.values(import.meta.glob<Look>('../../brands/*/look.json', { import: 'default', eager: true }))

export type Theme = 'auto' | 'light' | 'dark'
export type Density = 'comfortable' | 'compact'

/** `/app/<preset>/...` shows one look as a whole application (AppFrame.vue), whatever is chosen elsewhere. */
export const appLook = location.pathname.slice(import.meta.env.BASE_URL.length).match(/^app\/([a-z][a-z0-9-]*)(?:\/|$)/)?.[1]

const known = (name: string | null | undefined): name is string => !!name && presets.includes(name)
const stored = localStorage.getItem('demo.preset')
export const preset = ref(known(appLook) ? appLook : known(stored) ? stored : 'neutral')
export const theme = ref<Theme>((localStorage.getItem('demo.theme') as Theme | null) ?? 'auto')
export const density = ref<Density>((localStorage.getItem('demo.density') as Density | null) ?? 'comfortable')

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
  if (!appLook) localStorage.setItem('demo.preset', preset.value)
})
watchEffect(() => {
  const root = document.documentElement
  if (theme.value === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme.value)
  localStorage.setItem('demo.theme', theme.value)
})
watchEffect(() => {
  const root = document.documentElement
  if (density.value === 'comfortable') root.removeAttribute('data-density')
  else root.setAttribute('data-density', density.value)
  localStorage.setItem('demo.density', density.value)
})
// The thumbnails of the Looks page are documents of their own: they follow the theme chosen outside.
window.addEventListener('storage', event => {
  if (event.key === 'demo.theme' && event.newValue) theme.value = event.newValue as Theme
})
