// What the site looks like, for every page of it: the look, theme, density and motion on the screen,
// and how a person changes them. The address names them (addressKeys), so a link, a reload and Back
// bring the same picture; the router never sees these keys.
import { computed } from 'vue'
import { looks as shipped, type Look } from '../looks'
import { applications } from '../first'
import { brandLooks, chosen, density, densityChosen, missed, motion, preset, reset, theme, themeChosen, wanted } from '../presets'
import { samples } from '../samples'
import type { Theme } from '../../../ui/theme'
import { clean, differing, dressed, type Settings } from '../samples/address'
import type { Density } from '../samples/sample'

export { choose, chosen, density, missed, motion, preset as look, theme, themeChosen, wanted } from '../presets'

/** Looks derived from a brand (scripts/brand) come first. */
export const looks: readonly Look[] = [...brandLooks, ...shipped]
export const titleOf = (look: string): string => look.charAt(0).toUpperCase() + look.slice(1)

/** For the person who pressed a look and sees the one before. */
export const missedText = computed(() => (missed.value ? `${titleOf(missed.value)} could not be loaded. Press it again.` : ''))

/** The applications the site shows, in its order. */
export const apps = applications(samples)

/** The keys of the address that belong to the frame; no page may use them for itself. */
export const addressKeys = ['look', 'theme', 'density'] as const

/** How a page looks when nobody asked for anything: the home page wears what the application it shows wears. */
function usual(to: string): { look: string; theme: Theme } {
  const { pathname, searchParams } = new URL(clean(to, addressKeys), 'http://site')
  const app = pathname === '/' ? apps.find((each) => each.id === searchParams.get('app')) ?? apps[0]! : undefined
  return { look: app?.look ?? 'neutral', theme: app?.theme ?? 'auto' }
}

/** Somebody set something here, or came by an address that did. */
export const changed = computed(() => chosen.value || themeChosen.value || densityChosen.value || motion.value !== 'system')
/** Back to how this page looks for who chose nothing: every application in its own look again. */
export const resetAt = (to: string): void => reset(usual(to))

/** What an address has to say so that the page looks as it does now. */
export function settingsFor(to: string): Settings {
  const plain = usual(to)
  // The page that compares looks is about the one that is chosen: a colleague with another one gets the same picture.
  const said = chosen.value && new URL(to, 'http://site').pathname === '/looks'
  return {
    ...(preset.value === plain.look && !said ? {} : { look: preset.value }),
    ...(theme.value === plain.theme ? {} : { theme: theme.value }),
    ...(density.value === 'comfortable' ? {} : { density: density.value }),
  }
}

/** An application comes on the screen: the site takes its look and theme, as long as nobody chose others. */
export function dressFor(app: { look: string; theme?: Theme | undefined }): void {
  if (!themeChosen.value) theme.value = app.theme ?? 'auto'
  if (!chosen.value) preset.value = app.look
}

/** How an application looks where the site shows it: as somebody chose, else in its own look. */
export function dressOf(app: { look: string; theme?: Theme | undefined; density?: Density | undefined }): { look: string; theme: Theme; density: Density } {
  return {
    look: chosen.value ? wanted.value : app.look,
    theme: themeChosen.value ? theme.value : app.theme ?? theme.value,
    density: densityChosen.value ? density.value : app.density ?? density.value,
  }
}

/** The address of a sample application as the site shows it. */
export function appAddress(id: string, path = '/'): string {
  const app = samples.find((each) => each.id === id)!
  return `${import.meta.env.BASE_URL}${dressed(`app/${id}${path}`, differing(app, dressOf(app)))}`
}
