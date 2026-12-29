// Where this document stands, read from its address, and the few keys of the address that belong to
// the bar around a sample application: look, theme, density, the width of the frame, a forced state.
// The application never sees them (sampleHistory); a link, a reload and Back keep them.
import { createWebHistory, type RouterHistory } from 'vue-router'
import type { Theme } from '../../../ui/theme'
import type { Density, SampleEntry, Showing } from './sample'

/** The keys an application must not use in its own query. */
export const reserved = ['look', 'theme', 'density', 'width', 'show', 'story', 'still', 'bare'] as const
type Reserved = (typeof reserved)[number]
export type Settings = Partial<Record<Reserved, string>>

export const widths = ['1440', '1024', '390'] as const
export type Width = 'full' | (typeof widths)[number]
export const showings: readonly Showing[] = ['normal', 'loading', 'empty', 'error', 'slow', 'offline', 'refuse']

/**
 * `site`: the pages of the collection. `frame`: a sample application with the bar around it.
 * `sample`: the application alone, in the frame or opened with `?bare=1`.
 */
export interface Place {
  kind: 'site' | 'frame' | 'sample'
  /** The sample's id. */
  id?: string
  /** The address inside the application, with its own query and hash: `/orders?status=open`. */
  path: string
  settings: Settings
}

function parts(address: string): { path: string; query: string[]; hash: string } {
  const [rest = '', ...hash] = address.split('#')
  // At the first question mark: a value may hold others (?redirect=/orders?tab=open).
  const at = rest.indexOf('?')
  return { path: at < 0 ? rest : rest.slice(0, at), query: at < 0 ? [] : rest.slice(at + 1).split('&').filter(Boolean), hash: hash.length > 0 ? `#${hash.join('#')}` : '' }
}
const keyOf = (pair: string): string => pair.split('=')[0]!
const join = ({ path, query, hash }: ReturnType<typeof parts>): string => `${path}${query.length > 0 ? `?${query.join('&')}` : ''}${hash}`

/** The address without the bar's keys, the rest letter by letter as it was. The site keeps fewer keys to itself (`keys`). */
export function clean(address: string, keys: readonly string[] = reserved): string {
  const split = parts(address)
  return join({ ...split, query: split.query.filter((pair) => !keys.includes(keyOf(pair))) })
}

/** The address with these settings, and no others, behind its own query. */
export function dressed(address: string, settings: Settings, keys: readonly string[] = reserved): string {
  const split = parts(clean(address, keys))
  const own = reserved.flatMap((key) => (settings[key] === undefined ? [] : [`${key}=${encodeURIComponent(settings[key])}`]))
  return join({ ...split, query: [...split.query, ...own] })
}

export function settingsOf(search: string): Settings {
  const all = new URLSearchParams(search)
  return Object.fromEntries(reserved.flatMap((key) => (all.get(key) ? [[key, all.get(key)]] : []))) as Settings
}

/** Reads an address below `base`: `/app/<id>/...` is a sample, everything else the site. */
export function placeOf({ pathname, search, hash }: Pick<Location, 'pathname' | 'search' | 'hash'>, base: string): Place {
  const settings = settingsOf(search)
  const inApp = /^app\/([a-z][a-z0-9-]*)(\/.*)?$/.exec(pathname.slice(base.length))
  const own = clean(`${inApp ? inApp[2] ?? '/' : pathname}${search}${hash}`)
  if (!inApp) return { kind: 'site', path: own, settings }
  return { kind: settings.bare === '1' ? 'sample' : 'frame', id: inApp[1]!, path: own, settings }
}

/** Before the samples there was one application per look, `/app/<look>/`: the same page in the starter application now. */
export function moved(place: Place, samples: readonly Pick<SampleEntry, 'id'>[], looks: readonly string[]): string | undefined {
  const { id, path, settings } = place
  if (id === undefined || samples.some((sample) => sample.id === id) || !looks.includes(id)) return undefined
  return dressed(`app/starter${path}`, { look: id, ...settings })
}

/** What the address says and the sample's own choice does not say already. A sample without a theme of its own takes the one the visitor chose for the site (`kept`, as in first.ts): there `auto` is said, too. */
export function differing(entry: Pick<SampleEntry, 'look' | 'theme' | 'density'>, now: { look: string; theme: Theme; density: Density }, kept: string | null = null): Settings {
  return {
    ...(now.look === entry.look ? {} : { look: now.look }),
    ...(now.theme === (entry.theme ?? kept ?? 'auto') ? {} : { theme: now.theme }),
    ...(now.density === (entry.density ?? 'comfortable') ? {} : { density: now.density }),
  }
}

/**
 * A router's history that keeps some keys of the address to itself: they stay in the address of the
 * document and out of the routes. `keep` are the keys of an address that is gone to, `share` those
 * of a link that is copied or opened in a new tab.
 */
export function dressedHistory(base: string, keep: (to: string) => Settings, share: (to: string) => Settings, keys: readonly string[]): RouterHistory {
  const history = createWebHistory(base)
  return {
    base: history.base,
    get location() {
      return clean(history.location, keys)
    },
    get state() {
      // The address one came from is one of the application's, too: a way back leads there by it.
      const { state } = history
      return typeof state['back'] === 'string' ? { ...state, back: clean(state['back'], keys) } : state
    },
    push: (to, data) => history.push(dressed(to, keep(to), keys), data),
    replace: (to, data) => history.replace(dressed(to, keep(to), keys), data),
    go: history.go,
    listen: (callback) => history.listen((to, from, information) => callback(clean(to, keys), clean(from, keys), information)),
    createHref: (to) => history.createHref(dressed(to, share(to), keys)),
    destroy: history.destroy,
  }
}

/** The history of a sample's router: the bar's keys never reach the application. */
export function sampleHistory(base: string, keep: () => Settings, share: () => Settings): RouterHistory {
  return dressedHistory(base, keep, share, reserved)
}
