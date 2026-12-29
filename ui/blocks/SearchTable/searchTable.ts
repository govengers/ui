// The state behind SearchTable as plain functions: the table's sort as livewire sort terms, the
// search folded into the filter document, the router query read and written, the cursor window
// and the text of a refused read. SearchTable.vue wires them to useLiveList.
import type { SearchableFilterDocument } from '@/api/runtime'
import type { TableSort } from '../../Table/Table.vue'

/** The table's sort as livewire sort terms: "name" ascending, "-name" descending. */
export function sortTerms(sort: TableSort | null): string[] | undefined {
  if (sort === null) return undefined
  return [sort.direction === 'desc' ? `-${sort.key}` : sort.key]
}

/** A sort term from the URL back into the table's sort; anything else is no sort. */
export function parseSort(term: unknown): TableSort | null {
  if (typeof term !== 'string' || term === '' || term === '-') return null
  return term.startsWith('-') ? { key: term.slice(1), direction: 'desc' } : { key: term, direction: 'asc' }
}

/**
 * The filter the list reads with: the page's filter (FacetFilter, tabs) and the search, which
 * the server ANDs with `where`. A non-empty search replaces a search the page's filter carries;
 * nothing to filter by is no filter at all.
 */
export function composeFilter(filter: unknown, search: string): unknown {
  const term = search.trim()
  const base = typeof filter === 'object' && filter !== null ? (filter as SearchableFilterDocument<unknown>) : {}
  const composed: SearchableFilterDocument<unknown> = term === '' ? base : { ...base, search: term }
  return Object.keys(composed).length === 0 ? undefined : composed
}

export interface ListState {
  sort: TableSort | null
  page: number
  search: string
  /** Rows per page. */
  size: number
}

const count = (text: unknown): number | undefined => (typeof text === 'string' && /^[1-9]\d{0,8}$/.test(text) ? Number(text) : undefined)

/** The state an address carries under `sort`, `page`, `search` and `size`; what it lacks is as the list begins. */
export function stateOf(query: Readonly<Record<string, unknown>>, usual: Pick<ListState, 'sort' | 'size'>): ListState {
  const { search } = query
  return { sort: parseSort(query['sort']) ?? usual.sort, page: count(query['page']) ?? 1, search: typeof search === 'string' ? search : '', size: count(query['size']) ?? usual.size }
}

/** The state as a patch for the address: what is as the list begins takes its key out. */
export function patchOf(state: ListState, usual: Pick<ListState, 'sort' | 'size'>): Record<'sort' | 'page' | 'search' | 'size', string | undefined> {
  const term = sortTerms(state.sort)?.[0]
  return {
    sort: term === sortTerms(usual.sort)?.[0] ? undefined : term,
    page: state.page > 1 ? String(state.page) : undefined,
    search: state.search.trim() || undefined,
    size: state.size === usual.size ? undefined : String(state.size),
  }
}

export interface CursorWindow<Item> {
  rows: Item[]
  hasPrevious: boolean
  hasNext: boolean
}

/**
 * One page of the tiles a cursor list loaded so far: `index` counts pages of `size` rows. Next
 * exists while more rows are loaded or the server has more (useLiveList's hasMore).
 */
export function cursorWindow<Item>(items: Item[], index: number, size: number, hasMore: boolean): CursorWindow<Item> {
  const start = index * size
  return {
    rows: items.slice(start, start + size),
    hasPrevious: index > 0,
    hasNext: start + size < items.length || hasMore,
  }
}

/**
 * How many rows the server gives to a page: fewer than were asked for where its `MaximumLimit` is lower. `pages` is what
 * the runtime counts with that number, which leaves a few candidates; the rows of the page decide between them.
 * undefined where they do not, and then what was known before holds.
 */
export function givenSize({ size, total, pages, page, shown }: { size: number; total: number; pages: number; page: number; shown: number }): number | undefined {
  if (shown >= size || pages <= 1) return size
  const [least, most] = [Math.ceil(total / pages), Math.ceil(total / (pages - 1)) - 1]
  if (least === most) return least
  // A page that is not the last is full; the last one starts behind the full ones.
  const full = page < pages ? [shown] : page === pages ? [(total - shown) / (page - 1), shown] : []
  return [...full, size].find((each) => Number.isInteger(each) && each >= least && each <= most)
}

/** Whether stepping past window `index` needs the next tile: the next window is not fully loaded. */
export function needsMore(loaded: number, index: number, size: number): boolean {
  return loaded < (index + 2) * size
}

/** The ui.* key for a refusal with its own sentence; other errors show their message. Live errors carry no HTTP status: branch on code. */
export function errorKey(error: Error): 'ui.notFound' | 'ui.forbidden' | undefined {
  const code = 'code' in error ? error.code : undefined
  if (code === 'not_found') return 'ui.notFound'
  if (code === 'forbidden') return 'ui.forbidden'
  return undefined
}
