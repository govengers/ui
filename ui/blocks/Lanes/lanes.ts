// lanes: what Lanes takes, and what it draws from it: the tree of rows with the folded ones closed, and
// every thing on the axis in ms. Pure.
import type { IconName } from '../../Icon/icons'
import { stacked, type Conflict, type Placed, type Shift } from './rules'
import { isDay } from '../../dates'
import { asGiven, momentOf, type LaneTime } from './time'

export type LaneState = 'planned' | 'running' | 'paused' | 'waiting' | 'done' | 'failed' | 'skipped'

interface LaneThing {
  /** Unique in the whole of the lanes, not only in its row. */
  id: string
  label: string
  /** What is written on it instead of its name; '' for nothing. */
  text?: string | undefined
  /** What stands on it where its name has no room, and still says which one it is: of the number MO-2211 its end, "2211". */
  brief?: string | undefined
  /** A quieter second line on the bar: "6 WB-1500". Where one of them has it, all bars are two lines high. */
  detail?: string | undefined
  /** One more fact, for the card at the pointer and the table: "8.4 hours", "Karin Holt". */
  note?: string | undefined
  /** Before its name, in place of the sign of its state. */
  icon?: IconName | undefined
  /** Default `planned`: hollow, still to come. */
  state?: LaneState | undefined
  /** It cannot be moved; a text says why, "Booked with the lab". */
  fixed?: boolean | string | undefined
  /** The ids of what has to end before it begins. */
  after?: readonly string[] | undefined
  /** What it takes of its row's capacity in every period it covers. */
  load?: number | undefined
  /** Things of one series stand out together: the operations of one order. */
  series?: string | undefined
  /** What is wrong with it, in a few words: "waits for castors". */
  problem?: string | undefined
  /** `false`: how much is left before what is fixed is not said, because the page knows better: its parts come later than its date. */
  spare?: false | undefined
}
export interface LaneBar extends LaneThing {
  start: LaneTime
  /** A whole day is part of it. Without an end it still runs, up to now. */
  end?: LaneTime | undefined
  /** 0 to 1. */
  progress?: number | undefined
}
/** One moment: a gate, a delivery. Drawn as a diamond. */
export interface LaneMark extends LaneThing {
  at: LaneTime
  /** On a whole day: it is there when the day begins and not when it ends. A delivery, whose parts are used the same day. */
  early?: boolean | undefined
}
export type LaneItem = LaneBar | LaneMark

export interface LaneRow {
  id: string
  label: string
  /** Beside the name, quiet: "16 h a day". */
  note?: string | undefined
  icon?: IconName | undefined
  /** The row it belongs to; that one folds. */
  parent?: string | undefined
  bars: readonly LaneItem[]
  /** Nothing in it can be moved, or why: "Promised to the customer". The lock then stands at its name and not on every bar. */
  fixed?: boolean | string | undefined
  /** What it can do in one period; the sum of `load` is written under its bars. A row with children adds up theirs. */
  capacity?: number | undefined
  /**
   * Periods that will hold more than their bars say, once something happens that no bar shows yet: `text` stands in place of the
   * sum, "later 41.6 h", and `label` says the whole of it, "once the parts are here 41.6 of 24 h".
   */
  foreseen?: readonly { at: LaneTime; text: string; label: string }[] | undefined
  /** When this row is away: a holiday, a repair. Without a label it is only the ground, where the page says why for all rows. */
  away?: readonly { start: LaneTime; end: LaneTime; label?: string | undefined }[] | undefined
  /** For the columns behind the time, by their key. */
  values?: Readonly<Record<string, string>> | undefined
  /** Of a figure in `values` its share of the largest in that column, 0 to 1: drawn as a line under it, so that the most is found without reading. */
  shares?: Readonly<Record<string, number>> | undefined
  /** What this row alone could not load. */
  error?: string | undefined
}
export interface LaneColumn {
  key: string
  label: string
  /** Counted here instead of read from `values`: how far the row may still slip before something in it runs into what is fixed. */
  of?: 'spare' | undefined
}

/** Where something goes, in the form the bar was given in. A mark begins and ends in one moment. */
export interface LaneShift { id: string; row: string; start: LaneTime; end: LaneTime }
/** `id` begins before `after` has ended, by so many ms, or worked days where both have whole days. */
export type LaneConflict = Conflict
export interface LaneMove {
  /** What was moved. */
  id: string
  /** All that gets new dates in one change: the one that was moved, then what gives way to it. */
  shifts: [LaneShift, ...LaneShift[]]
  /** Every place where the plan contradicts itself after it. */
  conflicts: LaneConflict[]
  /** Moved alone, with Ctrl or Cmd: nothing gave way. */
  alone: boolean
}

/** `id` is to begin after `after` has ended; `cut`: no longer. */
export interface LaneLink { id: string; after: string; cut: boolean }

export const isMark = (item: LaneItem): item is LaneMark => 'at' in item

/** A thing with its place in ms. */
export interface Shown extends Placed { item: LaneItem; /** Up to now: it has no end yet. */ open: boolean }

/** It runs, or it did and rests: its beginning is no plan any more. */
export const hasBegun = ({ state }: LaneItem): boolean => state === 'running' || state === 'paused'

export function placed(item: LaneItem, row: string, now: number): Shown {
  const rest = { id: item.id, row, item, held: !!item.fixed || item.state === 'done' || item.state === 'failed' || item.state === 'skipped', after: item.after ?? [] }
  if (isMark(item)) {
    // A gate on a day closes with it: what ends that day is before it, what comes after begins the next.
    const early = item.early === true && isDay(item.at)
    const moment = momentOf(item.at, !early)
    return { ...rest, start: moment, end: moment, mark: true, days: isDay(item.at), open: false, ...(early ? { early } : {}) }
  }
  const start = momentOf(item.start)
  const open = item.end === undefined
  return { ...rest, start, end: open ? Math.max(start, now) : momentOf(item.end!, true), mark: false, days: isDay(item.start) && !open, open, ...(open || hasBegun(item) ? { begun: true } : {}) }
}
export function givenBack({ item }: Pick<Shown, 'item'>, { id, row, start, end }: Shift): LaneShift {
  if (isMark(item)) return { id, row, start: asGiven(item.at, end, item.early !== true), end: asGiven(item.at, end, item.early !== true) }
  return { id, row, start: asGiven(item.start, start), end: asGiven(item.end ?? item.start, end, true) }
}

/** The room before something booked: from the end of the last thing it waits for to its start. */
export interface Margin { id: string; from: number; to: number; text: string }

/** One row as it stands on the screen. */
export interface Line {
  row: LaneRow
  /** 1 for the outermost. */
  level: number
  /** Undefined without children. */
  open: boolean | undefined
  /** Its own things, or while it is closed those of everything in it: folding hides no date. */
  items: Shown[]
  /** From its first child's start to the last one's end, for an open row without bars of its own. */
  span: { start: number; end: number } | undefined
  tracks: number
  trackOf: ReadonlyMap<string, number>
}

/** Every row by its parent; one whose parent is not there stands outside, so that none is lost. */
function childrenOf(rows: readonly LaneRow[]): Map<string | undefined, LaneRow[]> {
  const ids = new Set(rows.map((row) => row.id))
  const found = new Map<string | undefined, LaneRow[]>()
  for (const row of rows) {
    const parent = row.parent !== undefined && ids.has(row.parent) && row.parent !== row.id ? row.parent : undefined
    found.set(parent, [...(found.get(parent) ?? []), row])
  }
  return found
}
/** A row and everything in it. */
export function within(rows: readonly LaneRow[], id: string): LaneRow[] {
  const children = childrenOf(rows)
  const collect = (row: string): LaneRow[] => (children.get(row) ?? []).flatMap((child) => [child, ...collect(child.id)])
  return [...rows.filter((row) => row.id === id), ...collect(id)]
}

export function linesOf(rows: readonly LaneRow[], folded: readonly string[], itemsOf: (row: LaneRow) => Shown[]): Line[] {
  const children = childrenOf(rows)
  const closed = new Set(folded)
  const collect = (row: LaneRow): Shown[] => [...itemsOf(row), ...(children.get(row.id) ?? []).flatMap(collect)]
  const lines: Line[] = []
  const walk = (row: LaneRow, level: number): void => {
    const inner = children.get(row.id)
    const open = inner && !closed.has(row.id)
    const own = itemsOf(row)
    // A row that has bars of its own shows them, open or closed: the sum of its steps.
    const items = inner && !open && own.length === 0 ? collect(row) : own
    const all = open && own.length === 0 ? collect(row) : []
    const { tracks, of } = stacked(items)
    lines.push({
      row, level, open, items, tracks, trackOf: of,
      span: all.length === 0 ? undefined : { start: Math.min(...all.map((each) => each.start)), end: Math.max(...all.map((each) => each.end)) },
    })
    if (open) for (const child of inner) walk(child, level + 1)
  }
  for (const row of children.get(undefined) ?? []) walk(row, 1)
  return lines
}

/** A part of it lies in the time that is shown; only then it is drawn. A mark for a day at the very beginning is one of the day before. */
export const isWithin = (item: Pick<Shown, 'start' | 'end' | 'early' | 'days'>, { from, to }: { from: number; to: number }): boolean => (item.end > from || (item.start === from && item.end === from && (item.early === true || !item.days))) && item.start < to

/** The range that holds everything, with a little room at both ends. */
export function rangeOf(items: readonly Pick<Shown, 'start' | 'end'>[], now: number, room = 0.03): { from: number; to: number } {
  if (items.length === 0) return { from: now, to: now + 86_400_000 }
  const from = Math.min(...items.map((item) => item.start))
  const to = Math.max(...items.map((item) => item.end))
  const extra = (to - from) * room
  return { from: from - extra, to: to + extra }
}

// ---- By keyboard: the rows are one tab stop ----

/** `item` undefined: the name of the row. */
export interface Place { row: string; item?: string | undefined }
export type Step = { to: Place } | { fold: string; open: boolean } | undefined

/** Where an arrow key leads: rows up and down, along a row from its name through its bars. Right opens a closed row, left closes it, then goes to the one it belongs to. */
export function stepTo(lines: readonly Pick<Line, 'row' | 'open' | 'level' | 'items'>[], from: Place, key: string, ends: boolean): Step {
  const at = lines.findIndex((line) => line.row.id === from.row)
  const line = lines[at]
  if (!line) return lines[0] && { to: { row: lines[0].row.id } }
  const along = byStart(line.items)
  const index = along.findIndex((item) => item.id === from.item)
  const go = (row: number): Step => {
    const next = lines[Math.min(lines.length - 1, Math.max(0, row))]!
    if (index < 0) return { to: { row: next.row.id } }
    // Down a column of bars it stays among the bars, at the one that stands nearest.
    const here = along[index]!
    const near = [...next.items].sort((left, right) => away(left, here) - away(right, here))[0]
    return { to: { row: next.row.id, item: near?.id } }
  }
  const item = (to: number): Step => ({ to: { row: from.row, item: along[to]?.id } })
  switch (key) {
    case 'ArrowDown': return go(at + 1)
    case 'ArrowUp': return go(at - 1)
    case 'PageDown': return go(at + 10)
    case 'PageUp': return go(at - 10)
    case 'ArrowRight':
      if (index < 0 && line.open === false) return { fold: line.row.id, open: true }
      return along.length === 0 ? undefined : item(Math.min(along.length - 1, index + 1))
    case 'ArrowLeft': {
      if (index > 0) return item(index - 1)
      if (index === 0) return { to: { row: from.row } }
      if (line.open) return { fold: line.row.id, open: false }
      const parent = lines.slice(0, at).reverse().find((other) => other.level < line.level)
      return parent && { to: { row: parent.row.id } }
    }
    case 'Home': return ends ? { to: { row: lines[0]!.row.id } } : { to: { row: from.row } }
    case 'End': return ends ? { to: { row: lines.at(-1)!.row.id } } : along.length > 0 ? item(along.length - 1) : undefined
    default: return undefined
  }
}
const middle = ({ start, end }: Pick<Shown, 'start' | 'end'>): number => (start + end) / 2
const away = (item: Shown, here: Shown): number => Math.max(item.start - here.end, here.start - item.end, 0) * 2 + Math.abs(middle(item) - middle(here))
export const byStart = <Item extends Pick<Shown, 'start' | 'end'>>(items: readonly Item[]): Item[] => [...items].sort((left, right) => left.start - right.start || left.end - right.end)
