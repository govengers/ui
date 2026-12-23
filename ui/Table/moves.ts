// Whether a new list of row keys follows from the one before it, so its rows may slide to their new
// places: a row came, went or moved. A first load, another page and a filter that replaces most rows
// are a new list, and more rows than the limit are too many to follow by eye; both swap at once.
import type { TableKey } from './Table.vue'

const limit = 50

export function follows(before: readonly TableKey[], now: readonly TableKey[]): boolean {
  const longer = Math.max(before.length, now.length)
  if (before.length === 0 || now.length === 0 || longer > limit) return false
  const known = new Set(before)
  return now.filter(key => known.has(key)).length * 2 >= longer
}
