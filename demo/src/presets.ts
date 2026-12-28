// Switches the style preset by enabling one <link> at a time (D45), and theme and density by
// attribute on <html> (D37, D38). Persisted in localStorage so a reload keeps the choice.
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

const links = new Map<string, HTMLLinkElement>()
for (const [path, url] of Object.entries(presetUrls)) {
  const name = nameOf(path)
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = url
  link.disabled = true
  document.head.append(link)
  links.set(name, link)
}

watchEffect(() => {
  for (const [name, link] of links) link.disabled = name !== preset.value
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
