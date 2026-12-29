// What stands in a navigation, and which entry is the current one. Shared by NavList and AppShell,
// so the sidebar, the rail, the bar and the phone's tabs always agree.
import type { RouteLocationNormalizedLoaded, RouteLocationRaw, Router } from 'vue-router'
import type { IconName } from '../Icon/icons'

/** A sign at the end of an entry. The label says what it means; it is never colour alone. */
export interface NavMark {
  icon: IconName
  label: string
  tone?: 'warning' | 'danger' | undefined
}

export interface NavItem {
  label: string
  to: RouteLocationRaw
  icon?: IconName | undefined
  /** How much waits here. 0 shows nothing. */
  count?: number | undefined
  /** What the number counts, with it: "16 waiting for payment". It is read out in its place and stands in the tooltip. */
  countLabel?: string | undefined
  mark?: NavMark | undefined
  /** Something new in it: full ink and weight. The others in the list step back. */
  unread?: boolean | undefined
  /** Paths that belong to it although they do not lie under `to`. */
  match?: string | readonly string[] | undefined
  /** Tells two entries with the same label apart. */
  id?: string | undefined
}

export interface NavGroup {
  label: string
  items: readonly NavItem[]
  /** Stands for the group where there is room for an icon only: the rail, the tiles. */
  icon?: IconName | undefined
  /** Folded until the person opens it. */
  folded?: boolean | undefined
  /** What it is remembered by, where its label changes with the language. */
  id?: string | undefined
}

export type NavEntry = NavItem | NavGroup

export const isGroup = (entry: NavEntry): entry is NavGroup => 'items' in entry
export const keyOf = (entry: NavEntry): string => ('id' in entry && entry.id) || entry.label
export const itemsOf = (entries: readonly NavEntry[]): NavItem[] => entries.flatMap(entry => isGroup(entry) ? entry.items : [entry])

/** Something is wrong or late there. */
export const isToned = (item: NavItem): boolean => item.mark?.tone !== undefined

/** What an entry that stands for others says for them, so that nothing waits unseen: how much, whether something is new, the most pressing sign. */
export function waitsIn(entries: readonly NavEntry[]): { count: number | undefined; unread: true | undefined; mark: NavMark | undefined } {
  const items = itemsOf(entries)
  const signOf = (tone: NavMark['tone']): NavMark | undefined => items.find(item => item.mark?.tone === tone)?.mark
  return {
    count: items.reduce((sum, item) => sum + (item.count ?? 0), 0) || undefined,
    unread: items.some(item => item.unread) || undefined,
    mark: signOf('danger') ?? signOf('warning'),
  }
}

/** The entry the page belongs to. `exact`: it is the page itself, not one above it. */
export interface Current { item: NavItem; exact: boolean }

type QueryValue = RouteLocationNormalizedLoaded['query'][string] | undefined
/** `?view` and `?view=` are the same, a name that is not there is another thing. A name may stand in the address more than once. */
const sameValue = (one: QueryValue, other: QueryValue): boolean => {
  const [a, b] = [one, other].map(value => value === undefined ? [] : [value].flat().map(each => each ?? ''))
  return a!.length === b!.length && a!.every((each, at) => each === b![at])
}

/**
 * The entry whose path is the route's, or the longest one above it: a record at /customers/42 keeps
 * "Customers". "/" is above everything and counts only for itself. An entry with a query (a view, a
 * project) needs the same values in the address and then goes before the one without. So does one with a
 * hash, a section of the page.
 */
export function currentOf(items: readonly NavItem[], route: Pick<RouteLocationNormalizedLoaded, 'path' | 'query' | 'matched'> & { hash?: string }, router: Router): Current | undefined {
  let best: Current | undefined
  let score = -1
  // Before the router's first answer the address is "/" whatever was opened: nothing is current yet.
  if (route.matched.length === 0) return undefined
  for (const item of items) {
    const target = router.resolve(item.to)
    const query = Object.entries(target.query)
    if (query.some(([name, value]) => !sameValue(route.query[name], value))) continue
    if (target.hash && target.hash !== route.hash) continue
    const paths = item.match === undefined ? [] : typeof item.match === 'string' ? [item.match] : item.match
    for (const path of [target.path, ...paths]) {
      const exact = route.path === path
      const above = path.replace(/\/+$/, '')
      if (!exact && (above === '' || !(route.path === above || route.path.startsWith(`${above}/`)))) continue
      const points = path.length * 100 + query.length + (target.hash ? 1 : 0)
      if (points <= score) continue
      score = points
      best = { item, exact: exact && path === target.path }
    }
  }
  return best
}

/** 1200 is "999+": a count says that something waits, not how much to the digit. */
export const countText = (count: number, most = 999): string => count > most ? `${most}+` : String(count)

/** A press on a link that opens it here: what the entries stood in closes. With a key held it opens a tab or a window, and the person stays. */
export const leadsAway = (event: MouseEvent): boolean => !!(event.target as Element).closest('a[href]') && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
