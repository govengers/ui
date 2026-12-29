// rules: what may move where, and what follows from it. A link means "starts after the end of". A move
// uses up the slack first; when none is left, what comes after shifts by the least that is needed, keeps
// its length and passes the push on. A gap is never closed by itself. What is fixed, over or has begun
// never gives way: there the conflict stands. Pure, in ms, `[start, end)`.
import { addDays, dayStart, minute, type Calendar } from './time'
import { stepMinutes, type Axis } from './axis'

/** A bar or a mark on the axis; a mark begins and ends in one moment. */
export interface Placed {
  id: string
  row: string
  start: number
  end: number
  mark: boolean
  /** Given in whole days: it begins and ends with a day, and its length is counted in worked days. */
  days: boolean
  /** A mark for a day that stands at its beginning. */
  early?: boolean | undefined
  /** Fixed, or over: it never gives way. */
  held: boolean
  /** It runs: its start is behind us, and only its end may still move. */
  begun?: boolean | undefined
  after: readonly string[]
}
export interface Shift { id: string; row: string; start: number; end: number }
/** `id` begins before `after` has ended; `by` in ms, `days` in worked days where both are whole days. */
export interface Conflict { id: string; after: string; by: number; days?: number | undefined }
export interface Consequence { /** What gives way, in the order of the chain. */ pushed: Shift[]; conflicts: Conflict[] }

/** The same length from another moment on: worked days for whole days, else the time on the clock. */
export function startingAt(item: Placed, start: number, calendar: Calendar): Pick<Shift, 'start' | 'end'> {
  if (item.mark) {
    // A gate on a day stands at the end of it.
    const moment = item.early ? calendar.worked(start) : item.days ? addDays(calendar.worked(dayStart(start - 1)), 1) : start
    return { start: moment, end: moment }
  }
  if (!item.days) return { start, end: start + item.end - item.start }
  const begin = calendar.worked(start)
  return { start: begin, end: calendar.endAfter(begin, Math.max(1, calendar.count(item.start, item.end))) }
}

/** Where one begins before the other has ended. */
export function conflictOf(item: Pick<Placed, 'id' | 'start' | 'days'>, before: Placed, calendar: Calendar): Conflict | undefined {
  if (before.end <= item.start) return undefined
  const days = item.days && before.days ? Math.max(1, calendar.count(item.start, before.end)) : undefined
  return { id: item.id, after: before.id, by: before.end - item.start, ...(days === undefined ? {} : { days }) }
}
const stays = (item: Placed): boolean => item.held || item.begun === true
/** Where a plan contradicts itself. */
export function conflictsIn(items: ReadonlyMap<string, Placed>, calendar: Calendar): Conflict[] {
  return [...items.values()].flatMap((item) => item.after.flatMap((id) => {
    const before = items.get(id)
    return (before && conflictOf(item, before, calendar)) ?? []
  }))
}

/** All of one thing's together, the worst first. */
export function conflictsOf(conflicts: readonly Conflict[]): Map<string, Conflict[]> {
  const found = new Map<string, Conflict[]>()
  for (const each of [...conflicts].sort((left, right) => right.by - left.by)) found.set(each.id, [...(found.get(each.id) ?? []), each])
  return found
}

/** What follows when one thing goes to a new place; `alone` moves nothing else and lets the conflicts stand. */
export function follow(items: ReadonlyMap<string, Placed>, change: Shift, calendar: Calendar, alone = false): Consequence {
  const plan = new Map(items)
  const changed = plan.get(change.id)
  if (changed) plan.set(change.id, { ...changed, ...change })
  const waiting = new Map<string, Placed[]>()
  for (const item of items.values()) for (const id of item.after) waiting.set(id, [...(waiting.get(id) ?? []), item])
  const pushed: string[] = []
  const queue = alone ? [] : [change.id]
  // A plan with a circle in it ends here instead of never.
  for (let left = items.size * 4; queue.length > 0 && left > 0; left--) {
    const id = queue.shift()!
    for (const { id: next } of waiting.get(id) ?? []) {
      const item = plan.get(next)!
      if (stays(item) || next === change.id) continue
      const earliest = Math.max(...item.after.map((before) => plan.get(before)?.end ?? -Infinity))
      if (earliest <= item.start) continue
      plan.set(next, { ...item, ...startingAt(item, earliest, calendar) })
      if (!pushed.includes(next)) pushed.push(next)
      queue.push(next)
    }
  }
  return {
    pushed: pushed.map((id) => { const { row, start, end } = plan.get(id)!; return { id, row, start, end } }),
    conflicts: conflictsIn(plan, calendar),
  }
}

/** Does it come after the other one, itself or through others? Then the other must not come after it. */
export function comesAfter(items: ReadonlyMap<string, Pick<Placed, 'after'>>, id: string, other: string): boolean {
  const seen = new Set<string>()
  const look = (at: string): boolean => {
    if (seen.has(at)) return false
    seen.add(at)
    return items.get(at)?.after.some((before) => before === other || look(before)) ?? false
  }
  return look(id)
}
/** How late a thing may end at the most: `before` is what stands fixed behind it, itself or at the end of the chain. */
export interface Limit { end: number; before: string }

/** For everything that has something fixed after it; what may move for ever is not in it. Backwards from what stays, with every length kept. */
export function limitsOf(items: ReadonlyMap<string, Placed>, calendar: Calendar): Map<string, Limit> {
  const waiting = new Map<string, Placed[]>()
  for (const item of items.values()) for (const id of item.after) waiting.set(id, [...(waiting.get(id) ?? []), item])
  const found = new Map<string, Limit | undefined>()
  const limitOf = (id: string): Limit | undefined => {
    if (found.has(id)) return found.get(id)
    // In a circle it is asked for again before it is known.
    found.set(id, undefined)
    let least: Limit | undefined
    for (const next of waiting.get(id) ?? []) {
      const behind = stays(next) ? undefined : limitOf(next.id)
      const limit = stays(next) ? { end: next.start, before: next.id } : behind && { end: latestStart(next, behind.end, calendar), before: behind.before }
      if (limit && (!least || limit.end < least.end)) least = limit
    }
    found.set(id, least)
    return least
  }
  for (const id of items.keys()) limitOf(id)
  return new Map([...found].filter((each): each is [string, Limit] => each[1] !== undefined))
}
/** Where it has to begin to be done by then. */
function latestStart(item: Placed, end: number, calendar: Calendar): number {
  if (!item.days) return end - (item.end - item.start)
  const last = calendar.worked(dayStart(end - 1), true)
  if (item.mark) return addDays(last, 1)
  let start = last
  for (let left = calendar.count(item.start, item.end); left > 1; left--) start = calendar.worked(addDays(start, -1), true)
  return start
}
/** What is left until then: worked days for whole days, else ms. Undefined when it is too late already: that is a conflict, and said as one. */
export function roomUntil({ end, days }: Pick<Placed, 'end' | 'days'>, limit: Limit | undefined, calendar: Calendar): { ms: number; days?: number } | undefined {
  if (!limit || limit.end < end) return undefined
  return { ms: limit.end - end, ...(days ? { days: calendar.count(end, limit.end) } : {}) }
}

/** The same as one number, for a column: worked days or ms, below zero when it is too late. */
export function slackOf(item: Pick<Placed, 'end' | 'days'>, limit: Limit, calendar: Calendar): number {
  if (!item.days) return limit.end - item.end
  return limit.end < item.end ? -calendar.count(limit.end, item.end) : calendar.count(item.end, limit.end)
}

// ---- A step, a place under the pointer ----

/** The minutes one step takes on this axis, unless the page says otherwise. */
export const stepOf = (axis: Axis, step?: number): number => step ?? stepMinutes[axis.scale]

/** So many ms away, on the grid of the step: whole weeks and days by the calendar, minutes on the full step. */
export function snapped(from: number, moment: number, step: number): number {
  if (step <= 0) return moment
  const days = step / 1440
  if (days < 1) {
    const day = dayStart(moment)
    const grid = step * minute
    return day + Math.round((moment - day) / grid) * grid
  }
  // Weeks keep their weekday, days their time.
  return addDays(from, Math.round((moment - from) / (step * minute)) * days)
}

/** The whole thing somewhere else. A bar of whole days lands on a worked day: the next one, on the way back the one before. */
export function movedTo(item: Placed, moment: number, step: number, calendar: Calendar): Pick<Shift, 'start' | 'end'> {
  const start = snapped(item.start, moment, step)
  if (!item.days || start >= item.start) return startingAt(item, start, calendar)
  return startingAt(item, item.mark ? addDays(calendar.worked(dayStart(start - 1), true), 1) : calendar.worked(start, true), calendar)
}

/** One of its ends somewhere else; at least one step, or one worked day, is left of it. */
export function endedAt(item: Placed, edge: 'start' | 'end', moment: number, step: number, calendar: Calendar): Pick<Shift, 'start' | 'end'> {
  const { start, end } = item
  const own = edge === 'start' ? start : end
  let to = snapped(own, moment, step)
  const least = Math.max(1, step % 1440 === 0 ? 1440 : step) * minute
  if (item.days && edge === 'end') {
    // The day before the end is the last one: it has to be a worked one, and over a weekend it goes on.
    to = addDays(calendar.worked(dayStart(to - 1), to < end), 1)
    return { start, end: Math.max(to, addDays(calendar.worked(start), 1)) }
  }
  if (item.days) return { start: Math.min(calendar.worked(to, to < start), calendar.worked(end - 1, true)), end }
  return edge === 'start' ? { start: Math.min(to, end - least), end } : { start, end: Math.max(to, start + least) }
}

// ---- In one row ----

/** The line of the row each bar is drawn on, so that none covers another: the first that is free. Marks lie on top. */
export function stacked(items: readonly Pick<Placed, 'id' | 'start' | 'end' | 'mark'>[]): { tracks: number; of: Map<string, number> } {
  const of = new Map<string, number>()
  const free: number[] = []
  for (const item of [...items].filter((each) => !each.mark).sort((left, right) => left.start - right.start || right.end - left.end)) {
    let track = free.findIndex((end) => end <= item.start)
    if (track < 0) track = free.length
    free[track] = Math.max(item.end, item.start + 1)
    of.set(item.id, track)
  }
  for (const item of items) if (item.mark) of.set(item.id, 0)
  return { tracks: Math.max(1, free.length), of }
}

/** What a row has to do in one unit of the axis (a day, an hour), and what it can. */
export interface Load { unit: number; load: number; ids: string[] }
/** The units with work in them. `loadOf` is what a thing takes in each worked day it covers. */
export function loadsIn(items: readonly Placed[], loadOf: (id: string) => number, axis: Axis, calendar: Calendar): Load[] {
  const found = new Map<number, Load>()
  for (const item of items) {
    const load = loadOf(item.id)
    if (load <= 0 || item.end <= axis.from || item.start >= axis.to) continue
    for (let unit = Math.floor(axis.at(item.start)); unit < axis.units && axis.timeAt(unit) < item.end; unit++) {
      if (item.days && !calendar.isWorked(axis.timeAt(unit))) continue
      const cell = found.get(unit) ?? { unit, load: 0, ids: [] }
      cell.load += load
      cell.ids.push(item.id)
      found.set(unit, cell)
    }
  }
  // Sums of tenths: 2.4 + 4.4 is not 6.800000000000001 hours.
  return [...found.values()].map((cell) => ({ ...cell, load: Math.round(cell.load * 100) / 100 })).sort((left, right) => left.unit - right.unit)
}
