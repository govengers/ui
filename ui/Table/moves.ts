// Whether a new list of row keys follows from the one before it, so its rows may slide to their new
// places: a row came, went or moved. A first load, another page and a filter that replaces most rows
// are a new list, and more rows than the limit are too many to follow by eye; both swap at once.
import type { TableKey } from './table'

export const limit = 50

export function follows(before: readonly TableKey[], now: readonly TableKey[]): boolean {
  const longer = Math.max(before.length, now.length)
  if (before.length === 0 || now.length === 0 || longer > limit) return false
  const known = new Set(before)
  return now.filter(key => known.has(key)).length * 2 >= longer
}

/**
 * The rows that are new in a list that stays the same one: created just now, or put back by an undo. Not
 * the one that comes up from the next page to the end of this one when another is deleted.
 */
export function arrivals(before: readonly TableKey[], now: readonly TableKey[]): TableKey[] {
  if (!follows(before, now)) return []
  const known = new Set(before)
  const last = now.length > before.length ? now.length : Math.max(...now.map((key, index) => (known.has(key) ? index : -1)))
  return now.filter((key, index) => !known.has(key) && index < last)
}
