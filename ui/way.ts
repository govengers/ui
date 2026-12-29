// way: the list a record was opened from, as it was left. The list keeps it, the page of the record reads
// it: to go through the records in the same order, and to get back to the same rows. It lives in the
// tab: a reload keeps it, another tab has none.
import { ref, shallowReactive } from 'vue'

export interface Way {
  /** The address of the list, with its search, filters, order and page. */
  address: string
  /** Its rows from the first one on screen, in their order; more join them when somebody goes past either end. */
  ids: readonly string[]
  /** How many rows stand before the first of them. */
  before: number
  /** Of all that match; null where the list cannot say. */
  total: number | null
  /** Rows on a page of the list. */
  size: number
  /** What was asked for, to read on: filter and order. */
  query: Readonly<Record<string, unknown>>
}

const ways = shallowReactive(new Map<string, Way>())
/** One more whenever all are forgotten: what was read from the storage alone is read again. */
const age = ref(0)
const key = (list: string): string => `ui.way.${list}`

export function keepWay(list: string, way: Way): void {
  ways.set(list, way)
  try {
    sessionStorage.setItem(key(list), JSON.stringify(way))
  } catch { /* no storage, or full: it lasts until the reload */ }
}

export function wayOf(list: string): Way | undefined {
  void age.value
  const known = ways.get(list)
  if (known) return known
  try {
    const kept = JSON.parse(sessionStorage.getItem(key(list)) ?? 'null') as Way | null
    return Array.isArray(kept?.ids) && typeof kept.address === 'string' ? kept : undefined
  } catch {
    return undefined
  }
}

/** Forgets every list: another person signs in at the same tab. Also those that only the storage knows since the last reload. */
export function forgetWays(): void {
  ways.clear()
  try {
    for (const name of Object.keys(sessionStorage)) if (name.startsWith(key(''))) sessionStorage.removeItem(name)
  } catch { /* no storage: nothing was kept */ }
  age.value++
}

/** The rows read past one end of the way join it: those it does not have yet, on their side of the ones it has. None: there it ends. */
export function joined(way: Way, side: 'before' | 'after', read: readonly string[]): Way {
  const known = new Set(way.ids)
  if (side === 'after') {
    const added = read.slice(Math.max(-1, ...read.map((id, index) => (known.has(id) ? index : -1))) + 1)
    return added.length === 0 ? { ...way, total: way.before + way.ids.length } : { ...way, ids: [...way.ids, ...added] }
  }
  const first = read.findIndex((id) => known.has(id))
  const added = first < 0 ? read : read.slice(0, first)
  return { ...way, ids: [...added, ...way.ids], before: added.length === 0 ? 0 : Math.max(0, way.before - added.length) }
}

/**
 * The address that leads back to the list: as it was left, or `usual` when nobody came from it. With `id`
 * it is the page of the list on which this record stands, and an open preview (`item`) is that of this one.
 */
export function backTo(list: string, usual: string, id?: string): string {
  const way = wayOf(list)
  if (!way) return usual
  const [address = '', hash] = way.address.split(/#(.*)/s)
  // At the first question mark: a search may hold others.
  const [path = '', search = ''] = address.split(/\?(.*)/s)
  const at = id === undefined ? -1 : way.ids.indexOf(id)
  if (at < 0) return way.address
  // All others stay as they were written: `?archived` alone is another thing than `?archived=`.
  let parts = search === '' ? [] : search.split('&')
  const is = (key: string) => (part: string): boolean => part === key || part.startsWith(`${key}=`)
  // A list without pages (`size` 0) has previews all the same.
  parts = parts.map((part) => (is('item')(part) ? `item=${encodeURIComponent(id!)}` : part))
  if (way.size > 0) {
    const page = Math.floor((way.before + at) / way.size) + 1
    const said = page > 1 ? [`page=${page}`] : []
    parts = parts.some(is('page')) ? parts.flatMap((part) => (is('page')(part) ? said : [part])) : [...parts, ...said]
  }
  return `${path}${parts.length === 0 ? '' : `?${parts.join('&')}`}${hash === undefined ? '' : `#${hash}`}`
}
