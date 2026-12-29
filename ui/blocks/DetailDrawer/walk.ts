// walk: the steps from one record to the next. A SearchTable has them for its whole list; a page that has
// only the ids of its rows gets the same from `walkOf`.
import type { TableKey } from '../../Table/Table.vue'

export interface Walk {
  /** Its place in the list, from 0; undefined when nobody knows. */
  at: number | undefined
  /** How many there are. */
  of: number | undefined
  /** It stood in the list and does no longer. */
  left?: boolean | undefined
  /** It is none of the rows on the screen, and nobody knows its place: they are those of another search. */
  elsewhere?: boolean | undefined
  /** The one before or after is still read: until it is there, what is open is the one that is left. */
  coming?: 'previous' | 'next' | undefined
  /** It did not come: asks for it again. */
  again?: (() => void) | undefined
  previous: (() => void) | undefined
  next: (() => void) | undefined
  /** The focus goes to its row. */
  focus?: (() => void) | undefined
}

export function walkOf(ids: readonly TableKey[], open: TableKey | null, go: (id: TableKey) => void): Walk {
  const at = ids.findIndex((id) => String(id) === String(open))
  // A filter leaves it out, or a link led here: the next one is the first of those that are there.
  if (at < 0 && open !== null && ids.length > 0) return { at: undefined, of: ids.length, elsewhere: true, previous: undefined, next: () => go(ids[0]!) }
  const to = (index: number): (() => void) | undefined => (at < 0 || ids[index] === undefined ? undefined : () => go(ids[index]!))
  return { at: at < 0 ? undefined : at, of: ids.length, previous: to(at - 1), next: to(at + 1) }
}
