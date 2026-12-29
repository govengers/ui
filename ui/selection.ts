// selection: which rows of a list are ticked: one, a range with Shift, a group, all. The keys of rows
// that are not here (another page, a filter) stay as they are.
import { computed, watch, type Ref } from 'vue'

type Key = string | number

export type Ticked = 'all' | 'some' | 'none'

function change<K extends Key>(from: readonly K[], keys: readonly K[], on: boolean): K[] {
  const touched = new Set(keys)
  if (!on) return from.filter((key) => !touched.has(key))
  const there = new Set(from)
  return [...from, ...keys.filter((key) => !there.has(key))]
}

interface Range<K> { from: K; end: K; on: boolean; before: K[]; after: K[] }

/** `order`: the keys as they stand under each other now, for a range. `takes`: which of them can be ticked at all. */
export function useSelection<K extends Key>(selected: Ref<K[]>, order: () => readonly K[], takes: (key: K) => boolean = () => true) {
  const chosen = computed(() => new Set(selected.value))
  // Where a range begins, what it does, and what was ticked before it: a range that gets shorter
  // again gives back what it took. `end` is its other end, `after` what it left behind.
  let range: Range<K> | undefined
  let latest: K | undefined

  /** The range goes on only while nobody else changed the selection. */
  function going(): Range<K> | undefined {
    if (range && (range.after.length !== selected.value.length || range.after.some((key) => !chosen.value.has(key)))) range = undefined
    return range
  }
  // At once, not with the next press or the next render: a selection that was emptied and put back would look like nothing had happened.
  watch(chosen, () => void going(), { flush: 'sync' })

  function tickedOf(keys: readonly K[]): Ticked {
    const own = keys.filter(takes)
    const count = own.filter((key) => chosen.value.has(key)).length
    return count === 0 ? 'none' : count === own.length ? 'all' : 'some'
  }

  function start(key: K, on: boolean): Range<K> {
    const after = change(selected.value, [key], on)
    return { from: key, end: key, on, before: after, after }
  }

  function stretch(from: Range<K>, to: K): Range<K> {
    const keys = order().filter(takes)
    const ends = [keys.indexOf(from.from), keys.indexOf(to)]
    if (ends.includes(-1)) return start(to, !chosen.value.has(to))
    // What it took and nobody sees now, in a group that was folded since: nobody gave that back.
    const [less, more] = from.on ? [from.before, from.after] : [from.after, from.before]
    const seen = new Set([...less, ...keys])
    return { ...from, end: to, after: change(from.before, [...keys.slice(Math.min(...ends), Math.max(...ends) + 1), ...more.filter((key) => !seen.has(key))], from.on) }
  }

  // The model may answer only with the next render, so a step sets it once. It gets a copy: a page may change
  // its own list in place, and what the range remembers must not change with it.
  function apply(next: Range<K>): void {
    range = next
    latest = next.end
    selected.value = [...next.after]
  }

  const toggle = (key: K): void => { if (takes(key)) apply(start(key, !chosen.value.has(key))) }

  /** From the last ticked row to this one, all like the first. */
  function extend(to: K): void {
    const from = going()
    if (from && takes(to)) apply(stretch(from, to))
    else toggle(to)
  }

  /** With the keys: from the row that has the focus to its neighbour. */
  function step(from: K, to: K): void {
    const before = going()
    if (takes(to)) apply(stretch(before?.end === from ? before : start(takes(from) ? from : to, true), to))
  }

  /** All of them, or none when all are ticked already. */
  function toggleAll(keys: readonly K[]): void {
    selected.value = change(selected.value, keys.filter(takes), tickedOf(keys) !== 'all')
    range = undefined
  }

  /** The row a person ticked last, also when nothing is ticked any more: there the focus goes on. */
  const last = (): K | undefined => latest
  /** From where a range would go on; undefined: there is none any more. */
  const anchor = (): K | undefined => going()?.end

  return { chosen, takes, tickedOf, toggle, extend, step, toggleAll, last, anchor }
}
