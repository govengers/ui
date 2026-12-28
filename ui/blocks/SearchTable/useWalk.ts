// The way through a list while one of its records is open beside it: where that one stands, and the one before
// and after it, over the edge of a page too. DetailDrawer takes the answer as its `walk`.
import { computed, nextTick, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import type { TableKey } from '../../Table/Table.vue'
import { stopOf } from '../../Table/useRowFocus'

export interface Walk<Item> {
  /** Its place in the whole list, from 0; undefined when nobody knows: opened by a link while the list shows another page. */
  at: number | undefined
  /** How many there are; undefined where the list has no total. */
  of: number | undefined
  /** It stood in the list and does no longer: a change took it out, or somebody deleted it. */
  left: boolean
  /** The record as the list has it, or had it last. */
  row: Item | undefined
  previous: (() => void) | undefined
  next: (() => void) | undefined
  /** The rows on the screen are there and it is not among them, and nobody knows its place: another search, a link. `next` leads to the first of them. */
  elsewhere: boolean
  /** The one before or after stands on another page, which is on its way: what is open is still the one that is left. */
  coming: 'previous' | 'next' | undefined
  /** That page did not come: it is asked for again. */
  again: (() => void) | undefined
  /** The focus goes to its row. */
  focus: () => void
}

export interface WalkedList<Item> {
  /** null while none is open, undefined where nothing opens. */
  open: Ref<TableKey | null | undefined>
  rows: () => readonly Item[]
  keyOf: (row: Item) => TableKey
  /** The rows are those of the query and the page that were asked for. */
  settled: () => boolean
  /** What the places belong to: with another one they begin anew. */
  query: () => string
  /** The place of the first row. */
  start: () => number
  size: () => number
  /** undefined for a list that is read on and on. */
  total: () => number | undefined
  /** Rows follow after those on the screen. */
  more: () => boolean
  turnTo: (page: number) => void
  failed: () => boolean
  retry: () => void
  /** The row in the table. */
  line: (key: TableKey) => HTMLElement | null
}

interface Place<Item> { key: TableKey; at: number; row: Item; query: string; total: number | undefined; vacant: boolean; left: boolean }
interface Held<Item> { rows: readonly Item[]; start: number; query: string; total: number | undefined }

export function useWalk<Item>(list: WalkedList<Item>): ComputedRef<Walk<Item>> {
  /** The last rows that were what somebody asked for: they stay on the screen while others are read. */
  const held = shallowRef<Held<Item>>({ rows: [], start: 0, query: '', total: undefined })
  /** Where the open one stands, and after it closed where it stood. */
  const place = shallowRef<Place<Item>>()
  /** The place that somebody goes to, on a page that is still read. */
  const wanted = shallowRef<number>()
  /** The one of a page that did not come. */
  const missed = shallowRef<number>()

  function look(): void {
    const key = list.open.value
    if (key === null || key === undefined) return
    const { rows, start, query, total } = held.value
    // An address has texts only.
    const index = rows.findIndex((row) => String(list.keyOf(row)) === String(key))
    if (index >= 0) return void (place.value = { key, at: start + index, row: rows[index]!, query, total, vacant: false, left: false })
    const was = place.value
    if (was === undefined || String(was.key) !== String(key) || was.query !== query) return void (place.value = undefined)
    // On another page of the same list nothing is known to have changed. Missing where it stood, it is gone from
    // there: to another place, or out of the list, which then is shorter.
    if (was.at < start || was.at > start + rows.length) return
    place.value = { ...was, vacant: true, left: was.left || total === undefined || total < (was.total ?? 0) }
  }
  watch([list.rows, list.settled], () => {
    if (!list.settled()) return
    held.value = { rows: list.rows(), start: list.start(), query: list.query(), total: list.total() }
    missed.value = undefined
    look()
    arrive()
  }, { immediate: true })
  watch(list.open, () => {
    wanted.value = missed.value = undefined
    look()
  }, { flush: 'sync' })
  watch(list.failed, (failed) => {
    if (!failed) return
    missed.value = wanted.value
    wanted.value = undefined
  })

  function arrive(): void {
    if (wanted.value === undefined) return
    const { rows, start } = held.value
    const here = Math.floor(wanted.value / list.size()) * list.size() === start
    const row = here ? rows[Math.min(wanted.value - start, rows.length - 1)] : undefined
    if (row === undefined) wanted.value = undefined
    else show(row)
  }
  function show(row: Item): void {
    const key = list.keyOf(row)
    list.open.value = key
    // The list goes along, so that the row is in sight when the record closes.
    void nextTick(() => list.line(key)?.scrollIntoView?.({ block: 'nearest' }))
  }
  function go(to: number): void {
    const row = held.value.rows[to - held.value.start]
    if (row !== undefined) {
      // Back before the next page has come, or when it did not come: that one is not wanted any more.
      if (wanted.value !== undefined || missed.value !== undefined) list.turnTo(Math.floor(held.value.start / list.size()))
      wanted.value = missed.value = undefined
      return show(row)
    }
    if (to === missed.value) return again()
    wanted.value = to
    list.turnTo(Math.floor(to / list.size()))
  }
  function again(): void {
    wanted.value = missed.value
    missed.value = undefined
    list.retry()
  }
  function focus(): void {
    const { rows, start } = held.value
    const row = place.value && (rows.find((each) => list.keyOf(each) === place.value!.key) ?? rows[Math.max(0, Math.min(place.value.at - start, rows.length - 1))])
    const line = row && list.line(list.keyOf(row))
    if (line) stopOf(line)?.focus()
  }

  return computed(() => {
    const now = list.open.value === null || list.open.value === undefined ? undefined : place.value
    const { start, rows } = held.value
    // Where the open one is gone, the next has come up to its place.
    const from = wanted.value ?? now?.at
    const elsewhere = from === undefined && list.open.value !== null && list.open.value !== undefined && rows.length > 0
    const after = from === undefined ? undefined : wanted.value === undefined && now?.vacant ? from : from + 1
    const before = from === undefined ? -1 : from - 1
    const total = list.total()
    return {
      at: now?.vacant ? undefined : now?.at,
      of: total,
      left: now?.left ?? false,
      row: now?.row,
      previous: before >= 0 ? () => go(before) : undefined,
      next: elsewhere ? () => go(start) : after !== undefined && (total === undefined ? after < start + rows.length || list.more() : after < total) ? () => go(after) : undefined,
      elsewhere,
      coming: wanted.value === undefined || now === undefined ? undefined : wanted.value > now.at ? 'next' : 'previous',
      again: missed.value === undefined ? undefined : again,
      focus,
    }
  })
}
