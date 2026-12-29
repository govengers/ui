// load: what LoadGrid takes and what stands in each of its cells: the things of one row in one period, one
// behind the other to one scale, and what of them goes beyond the capacity. Pure.
import type { IconName } from '../../Icon/icons'

export interface LoadPeriod {
  key: string
  /** "This week". */
  label: string
  /** Quiet behind it: "Feb 8". */
  note?: string | undefined
  /** The one we are in. */
  now?: boolean | undefined
}
export interface LoadRow {
  id: string
  label: string
  /** Quiet beside the name: "4 d a week". */
  note?: string | undefined
  /** Rows of one group stand together under its name. */
  group?: string | undefined
  /** What it can do in a period, the same in each or by the key of the period. */
  capacity: number | Readonly<Record<string, number>>
  /** Why it can do nothing in a period, by its key: "Away". */
  away?: Readonly<Record<string, string>> | undefined
  /** What this row alone could not load. */
  error?: string | undefined
}
export interface LoadItem {
  id: string
  /** Its whole name, "FW-219 Radio drops after an hour". */
  label: string
  /** What is written on it, "FW-219"; without it the name, where there is room. */
  text?: string | undefined
  /** On the shortest strips instead of `text`: "219", where the row says the rest. */
  number?: string | undefined
  /** How much of the capacity it takes. */
  amount: number
  /** Where it stands. Without a row or a period it is not planned yet. */
  row?: string | null | undefined
  period?: string | null | undefined
  /** Default `planned`: hollow. */
  state?: 'planned' | 'running' | 'done' | undefined
  /** It cannot be moved; a text says why. What is done cannot either. */
  fixed?: boolean | string | undefined
  /** What is wrong with it: "Blocked by HW-88". It has a warning sign, or its own `icon`. */
  problem?: string | undefined
  /** One more fact for its card. */
  note?: string | undefined
  icon?: IconName | undefined
}
export interface LoadPlace { row: string; period: string }
/** `to` null: out of the plan again; `from` null: it was not planned. */
export interface LoadMove { id: string; from: LoadPlace | null; to: LoadPlace | null }

/** A thing in a cell, in the units of the capacity from its start. */
export interface Part {
  item: LoadItem
  at: number
  size: number
  /** So much of its end lies beyond the capacity. */
  over: number
  /** It would come here by a move that is not made yet. */
  comes: boolean
}
export interface Cell {
  row: string
  period: string
  capacity: number
  parts: Part[]
  /** What a move would take away from here. */
  goes: LoadItem[]
  /** With the moves, and without them. */
  load: number
  was: number
}
export interface Sum { load: number; capacity: number }

/** Sums of tenths: 2.4 + 4.4 is not 6.800000000000001. */
const exact = (amount: number): number => Math.round(amount * 1000) / 1000
export const isHeld = (item: LoadItem): boolean => !!item.fixed || item.state === 'done'
export const placeOf = ({ row, period }: LoadItem): LoadPlace | null => (row != null && period != null ? { row, period } : null)
export const samePlace = (left: LoadPlace | null | undefined, right: LoadPlace | null | undefined): boolean => left?.row === right?.row && left?.period === right?.period
export const capacityOf = ({ capacity }: LoadRow, period: string): number => (typeof capacity === 'number' ? capacity : capacity[period] ?? 0)
export const cellKey = (row: string, period: string): string => JSON.stringify([row, period])

/** Moves as they would be made now: from where each thing stands, without what is gone, held or there already. */
export function due(moves: readonly LoadMove[], items: ReadonlyMap<string, LoadItem>): LoadMove[] {
  return moves.flatMap((move) => {
    const item = items.get(move.id)
    const from = item ? placeOf(item) : null
    return !item || isHeld(item) || samePlace(from, move.to) ? [] : [{ ...move, from }]
  })
}

export interface CellsOptions {
  rows: readonly LoadRow[]
  periods: readonly LoadPeriod[]
  items: readonly LoadItem[]
  moves?: readonly LoadMove[]
  /** Things that were put into a cell here, by the key of that cell, the last one last. */
  arrived?: ReadonlyMap<string, string>
}
/**
 * Every cell with what stands in it: what is done first, then in the order given, then what was put there, then
 * what nobody has given an amount, then what would come. So it is the one that was just added that lies beyond the line, not one that was there.
 */
export function cellsOf({ rows, periods, items, moves = [], arrived = new Map() }: CellsOptions): Map<string, Cell> {
  const going = new Map(moves.map((move) => [move.id, move]))
  const cells = new Map<string, Cell>()
  for (const row of rows) for (const { key } of periods) cells.set(cellKey(row.id, key), { row: row.id, period: key, capacity: capacityOf(row, key), parts: [], goes: [], load: 0, was: 0 })
  const stays: [Cell, LoadItem, boolean][] = []
  for (const item of items) {
    const place = placeOf(item)
    const from = place ? cells.get(cellKey(place.row, place.period)) : undefined
    const move = going.get(item.id)
    if (from) from.was = exact(from.was + item.amount)
    if (from && (!move || samePlace(move.to, place))) stays.push([from, item, false])
    else if (move) {
      from?.goes.push(item)
      const to = move.to ? cells.get(cellKey(move.to.row, move.to.period)) : undefined
      if (to) stays.push([to, item, true])
    }
  }
  const added = new Map([...arrived.keys()].map((id, index) => [id, index]))
  const turn = ([cell, item, comes]: [Cell, LoadItem, boolean]): number => {
    if (comes) return Infinity
    // Without a length it begins where the last one ends, so none lies on it.
    if (item.amount === 0) return Number.MAX_VALUE
    if (item.state === 'done') return 0
    return arrived.get(item.id) === cellKey(cell.row, cell.period) ? 2 + added.get(item.id)! : 1
  }
  for (const [cell, item, comes] of stays.map((each) => [turn(each), each] as const).sort(([left], [right]) => (left === right ? 0 : left - right)).map(([, each]) => each)) {
    const at = cell.load
    cell.load = exact(at + item.amount)
    cell.parts.push({ item, at, size: item.amount, over: exact(Math.min(item.amount, Math.max(0, cell.load - cell.capacity))), comes })
  }
  return cells
}

/** What stands nowhere yet; with a move, what it would leave there. A row or a period that is not among the shown ones is the page's to leave out: here it is neither in a cell nor in this. */
export function unplanned(items: readonly LoadItem[], moves: readonly LoadMove[] = []): LoadItem[] {
  const going = new Map(moves.map((move) => [move.id, move]))
  return items.filter((item) => (going.has(item.id) ? going.get(item.id)!.to === null : placeOf(item) === null))
}

/**
 * The amount a strip is as long as, one for all of them, so that a day is as long here as there. There is room
 * behind the largest capacity to see what is too much; one cell with ten times as much does not press the
 * others flat (`scaleOf`). In steps, so that not every move draws all strips a little longer or shorter.
 */
export function reachOf(cells: Iterable<Cell>): number {
  let most = 0
  let load = 0
  for (const cell of cells) {
    most = Math.max(most, cell.capacity)
    load = Math.max(load, cell.was)
  }
  return most === 0 ? Math.max(1, load) : most * ([1.25, 1.5, 2].find((times) => load <= most * times) ?? 2.5)
}

/**
 * Where an amount lies in a strip, 0 to 1. Up to the capacity always to the one scale; what goes beyond the end of
 * the strip is pressed together behind the line, so that every thing can still be seen and taken.
 */
export function scaleOf(reach: number, capacity: number, total: number): (amount: number) => number {
  const press = total > reach && total > capacity ? Math.max(0, reach - capacity) / (total - capacity) : 1
  return (amount) => (amount <= capacity ? amount : capacity + (amount - capacity) * press) / reach
}

/**
 * The ends of the things in a strip, 0 to 1, moved so that a short one has the room its number needs, for a box without
 * a name says nothing. Before the line it takes that from its longer neighbour, which stays the longer one; the sum
 * ends where it did. Behind the line it pushes on what comes after it, as far as the strip goes.
 */
export function legible(ends: readonly number[], needs: readonly { before: number; behind: number }[], line: number): number[] {
  const out = [...ends]
  const size = (at: number): number => (at in needs ? out[at + 1]! - out[at]! : 0)
  needs.forEach(({ before }, at) => {
    const lack = before - size(at)
    if (lack <= 0 || out[at + 1]! > line) return
    const from = size(at - 1) > size(at + 1) || !(out[at + 2]! <= line) ? at - 1 : at + 1
    if (lack > Math.min(size(from) - (needs[from]?.before ?? 0), (size(from) - size(at)) / 2)) return
    if (from < at) out[at]! -= lack
    else out[at + 1]! += lack
  })
  needs.forEach(({ behind }, at) => {
    const [from, to] = [Math.max(out[at]!, line), out[at + 1]!]
    const lack = behind - (to - from)
    // Cut by the line, its number stands on the longer side.
    if (lack <= 0 || to <= line || from - out[at]! > to - from + 1e-6 || lack > 1 - out.at(-1)!) return
    for (let next = at + 1; next < out.length; next++) out[next]! += lack
  })
  return out
}

/** Which of them have no room for their number even so. It stands on the longer side of the line; `least`: what it takes there without any margin. */
export function nameless(ends: readonly number[], needs: readonly { least: number }[], line: number): number[] {
  return needs.flatMap(({ least }, at) => {
    const [from, to] = [ends[at]!, ends[at + 1]!]
    return Math.max(Math.min(to, line) - from, to - Math.max(from, line)) < least ? [at] : []
  })
}

export function sumOf(cells: Iterable<Cell>, belongs: (cell: Cell) => boolean): Sum {
  const sum = { load: 0, capacity: 0 }
  for (const cell of cells) if (belongs(cell)) {
    sum.load = exact(sum.load + cell.load)
    sum.capacity = exact(sum.capacity + cell.capacity)
  }
  return sum
}

/** What is left there with this thing in it; below zero it is too much. */
export function roomWith(item: LoadItem, cell: Cell): number {
  return exact(cell.capacity - cell.was - (samePlace(placeOf(item), cell) ? 0 : item.amount))
}

// ---- By keys ----

/** The things as the arrows walk them: the rows from top to bottom, then what is not planned. `null` is that. */
export interface Stops { row: string | null; items: { id: string; period: number }[] }

export function stopsOf(rows: readonly LoadRow[], periods: readonly LoadPeriod[], cells: ReadonlyMap<string, Cell>, tray: readonly LoadItem[]): Stops[] {
  return [
    ...rows.filter((row) => row.error === undefined).map((row) => ({ row: row.id, items: periods.flatMap(({ key }, period) => (cells.get(cellKey(row.id, key))?.parts ?? []).map(({ item }) => ({ id: item.id, period }))) })),
    { row: null, items: tray.map((item) => ({ id: item.id, period: 0 })) },
  ]
}
/** From one thing to the next; undefined: the key is not for this, or there is nothing that way. */
export function walk(stops: readonly Stops[], from: string, key: string, whole: boolean): string | undefined {
  const at = stops.findIndex((stop) => stop.items.some((item) => item.id === from))
  if (at < 0) return undefined
  const line = stops[at]!.items
  const index = line.findIndex((item) => item.id === from)
  const { period } = line[index]!
  /** The next row with something in it, there the thing in the same period, else in the nearest one. */
  const down = (by: 1 | -1): string | undefined => {
    for (let next = at + by; next >= 0 && next < stops.length; next += by) {
      const near = [...stops[next]!.items].sort((left, right) => Math.abs(left.period - period) - Math.abs(right.period - period))[0]
      if (near) return near.id
    }
    return undefined
  }
  switch (key) {
    case 'ArrowRight': return line[index + 1]?.id
    case 'ArrowLeft': return line[index - 1]?.id
    case 'ArrowDown': return down(1)
    case 'ArrowUp': return down(-1)
    case 'Home': return (whole ? stops.find((stop) => stop.items.length > 0)?.items : line)?.[0]?.id
    case 'End': return (whole ? [...stops].reverse().find((stop) => stop.items.length > 0)?.items : line)?.at(-1)?.id
    default: return undefined
  }
}
/** Where a lifted thing goes with an arrow. Below the last row it is out of the plan, where that is allowed. */
export function stepped(place: LoadPlace | null, key: string, { rows, periods, tray }: { rows: readonly { id: string }[]; periods: readonly LoadPeriod[]; tray: boolean }): LoadPlace | null | undefined {
  const now = Math.max(0, periods.findIndex((period) => period.now))
  if (rows.length === 0 || periods.length === 0) return undefined
  if (place === null) return key === 'ArrowUp' ? { row: rows.at(-1)!.id, period: periods[now]!.key } : ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key) ? null : undefined
  const row = rows.findIndex((each) => each.id === place.row)
  const period = periods.findIndex((each) => each.key === place.period)
  const to = (nextRow: number, nextPeriod: number): LoadPlace => ({ row: rows[Math.min(rows.length - 1, Math.max(0, nextRow))]!.id, period: periods[Math.min(periods.length - 1, Math.max(0, nextPeriod))]!.key })
  switch (key) {
    case 'ArrowDown': return tray && row === rows.length - 1 ? null : to(row + 1, period)
    case 'ArrowUp': return to(row - 1, period)
    case 'ArrowRight': return to(row, period + 1)
    case 'ArrowLeft': return to(row, period - 1)
    case 'Home': return to(row, 0)
    case 'End': return to(row, periods.length - 1)
    default: return undefined
  }
}
