// Whether a new list of row keys follows from the one before it, so its rows may slide to their new
// places: a row came, went or moved. A first load, another page and a filter that replaces most rows
// are a new list, and more rows than the limit are too many to follow by eye; both swap at once.
import type { TableKey } from './table'

export const limit = 50

/** At least half of the longer one is in both: it is the same list, however long. */
export function stays(before: readonly TableKey[], now: readonly TableKey[]): boolean {
  if (before.length === 0 || now.length === 0) return false
  const known = new Set(before)
  return now.filter(key => known.has(key)).length * 2 >= Math.max(before.length, now.length)
}

export const follows = (before: readonly TableKey[], now: readonly TableKey[]): boolean => Math.max(before.length, now.length) <= limit && stays(before, now)

/**
 * The rows that are new in a list that stays the same one: created just now, or put back by an undo. The first one of
 * an empty list, too. Not the one that comes up from the next page to the end of this one when another is deleted, also
 * when it comes a moment later: `gone` rows had left by then, and as many may follow.
 */
export function arrivals(before: readonly TableKey[], now: readonly TableKey[], gone = 0): TableKey[] {
  if (before.length === 0 && now.length === 1) return [...now]
  if (!follows(before, now)) return []
  const known = new Set(before)
  const last = now.length > before.length + gone ? now.length : Math.max(...now.map((key, index) => (known.has(key) ? index : -1)))
  return now.filter((key, index) => !known.has(key) && index < last)
}
