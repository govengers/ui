// The ticked rows of a Table: one, a range with Shift, a group, all. The keys of rows that are not here
// (another page) stay as they are.
import { computed, type Ref } from 'vue'
import type { TableKey } from './table'

export type Ticked = 'all' | 'some' | 'none'

function change(from: readonly TableKey[], keys: readonly TableKey[], on: boolean): TableKey[] {
  const touched = new Set(keys)
  if (!on) return from.filter((key) => !touched.has(key))
  const there = new Set(from)
  return [...from, ...keys.filter((key) => !there.has(key))]
}

interface Range { from: TableKey; end: TableKey; on: boolean; before: TableKey[]; after: TableKey[] }

/** `order`: the keys as they stand under each other now, for a range. */
export function useSelection(selected: Ref<TableKey[]>, order: () => readonly TableKey[]) {
  const chosen = computed(() => new Set(selected.value))
  // Where a range begins, what it does, and what was ticked before it: a range that gets shorter
  // again gives back what it took. `end` is its other end, `after` what it left behind.
  let range: Range | undefined

  /** The range goes on only while nobody else changed the selection. */
  function going(): Range | undefined {
    if (range && (range.after.length !== selected.value.length || range.after.some((key) => !chosen.value.has(key)))) range = undefined
    return range
  }

  function tickedOf(keys: readonly TableKey[]): Ticked {
    const count = keys.filter((key) => chosen.value.has(key)).length
    return count === 0 ? 'none' : count === keys.length ? 'all' : 'some'
  }

  function start(key: TableKey, on: boolean): Range {
    const after = change(selected.value, [key], on)
    return { from: key, end: key, on, before: after, after }
  }

  function stretch(from: Range, to: TableKey): Range {
    const keys = order()
    const ends = [keys.indexOf(from.from), keys.indexOf(to)]
    if (ends.includes(-1)) return start(to, !chosen.value.has(to))
    return { ...from, end: to, after: change(from.before, keys.slice(Math.min(...ends), Math.max(...ends) + 1), from.on) }
  }

  // The model may answer only with the next render, so a step sets it once.
  function apply(next: Range): void {
    range = next
    selected.value = next.after
  }

  const toggle = (key: TableKey): void => apply(start(key, !chosen.value.has(key)))

  /** From the last ticked row to this one, all like the first. */
  function extend(to: TableKey): void {
    const from = going()
    if (from) apply(stretch(from, to))
    else toggle(to)
  }

  /** With the keys: from the row that has the focus to its neighbour. */
  function step(from: TableKey, to: TableKey): void {
    const before = going()
    apply(stretch(before?.end === from ? before : start(from, true), to))
  }

  /** All of them, or none when all are ticked already. */
  function toggleAll(keys: readonly TableKey[]): void {
    selected.value = change(selected.value, keys, tickedOf(keys) !== 'all')
    range = undefined
  }

  /** The row a person ticked last. */
  const last = (): TableKey | undefined => range?.end

  return { chosen, tickedOf, toggle, extend, step, toggleAll, last }
}
