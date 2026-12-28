// What the site looks like, for every page of it: the look, theme, density and motion on the screen,
// and how a person changes them. The address names them (addressKeys), so a link, a reload and Back
// bring the same picture; the router never sees these keys.
import { looks as shipped, type Look } from '../looks'
import { applications } from '../first'
import { brandLooks, chosen, density, preset, theme } from '../presets'
import { samples } from '../samples'
import { clean, type Settings } from '../samples/address'

export { choose, chosen, density, motion, preset as look, theme, wanted } from '../presets'

/** Looks derived from a brand (scripts/brand) come first. */
export const looks: readonly Look[] = [...brandLooks, ...shipped]
export const titleOf = (look: string): string => look.charAt(0).toUpperCase() + look.slice(1)

/** The applications the site shows, in its order. */
export const apps = applications(samples)

/** The keys of the address that belong to the frame; no page may use them for itself. */
export const addressKeys = ['look', 'theme', 'density'] as const

/** The look a page has when nobody asked for one: the home page wears that of the application it shows. */
function usual(to: string): string {
  const { pathname, searchParams } = new URL(clean(to, addressKeys), 'http://site')
  if (pathname !== '/') return 'neutral'
  return (apps.find((app) => app.id === searchParams.get('app')) ?? apps[0]!).look
}

/** What an address has to say so that the page looks as it does now. */
export function settingsFor(to: string): Settings {
  return {
    ...(preset.value === usual(to) ? {} : { look: preset.value }),
    ...(theme.value === 'auto' ? {} : { theme: theme.value }),
    ...(density.value === 'comfortable' ? {} : { density: density.value }),
  }
}

/** An application comes on the screen: the site takes its look, as long as nobody chose one. */
export function dressFor(app: { look: string }): void {
  if (!chosen.value) preset.value = app.look
}

/** The address of a sample application in the look, theme and density of the site. */
export function appAddress(id: string, path = '/', more = ''): string {
  const app = apps.find((each) => each.id === id)
  const query = new URLSearchParams({
    ...(preset.value === app?.look ? {} : { look: preset.value }),
    ...(theme.value === (app?.theme ?? 'auto') ? {} : { theme: theme.value }),
    ...(density.value === (app?.density ?? 'comfortable') ? {} : { density: density.value }),
  }).toString()
  const all = [query, more].filter(Boolean).join('&')
  return `${import.meta.env.BASE_URL}app/${id}${path}${all ? `?${all}` : ''}`
}

