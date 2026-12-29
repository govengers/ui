// What the planner asks the hall: may this order go out, which one of a full day can wait, and what a
// day would look like with this work on it. Pure, over the days that are planned.
import { hoursPer } from '../data/catalogue'
import { ops, type Op, type ProductionOrder, type State } from '../data/model'
import { applied } from './changes'
import { shift } from './fixes'
import { coverage, days, horizon, isDone, isFinished, loadOf, plan, round, type Cell } from './plan'
import { Refused } from './refused'

/** Orders go to the hall so many days ahead. */
export const releaseAhead = 2

/** Why an order stays in the office; undefined when it may go to the hall. */
export function notReleasable(state: State, order: ProductionOrder): Refused | undefined {
  if (order.released) return new Refused('released', { order: order.id })
  if (order.day.saw > releaseAhead) return new Refused('tooSoon', { order: order.id, day: order.day.saw })
  const missing = coverage(state, 'TU-6060').demands.find((demand) => demand.order === order.id && demand.op === 'saw' && demand.covered > 0)
  return missing && new Refused('partsMissing', { order: order.id, item: 'TU-6060', day: missing.covered })
}

export const isBegun = (order: ProductionOrder, op: Op): boolean => order.made[op] > 0 || order.running?.op === op
export const hoursOf = (order: ProductionOrder, op: Op): number => round(order.quantity * hoursPer(order.item, op))
const cellOf = (load: readonly Cell[], op: Op, day: number): Cell | undefined => load.find((cell) => cell.op === op && cell.day === day)
const promisedDay = (state: State, order: ProductionOrder): number | undefined => {
  const sale = state.sales.find((each) => each.id === order.order)
  return sale?.lines.find((line) => line.made === order.id)?.promised ?? sale?.promised ?? undefined
}

/** `spare`: working days left before its customer waits; null for stock. */
export interface Relief { order: string; day: number; hours: number; spare: number | null }
/**
 * Which work of a full day can wait, and until when: what is made for stock first, then what has the
 * most time left, on the first day where it makes no other day too full and no customer wait.
 */
export function reliefFor(state: State, { op, day }: Pick<Cell, 'op' | 'day'>): Relief | undefined {
  const before = loadOf(state)
  const here = cellOf(before, op, day)
  if (here === undefined || day < 1) return undefined
  const candidates = here.orders.flatMap((id) => {
    const order = state.production.find((each) => each.id === id)!
    const promised = promisedDay(state, order)
    return isBegun(order, op) || isDone(order, op) ? [] : [{ order, spare: promised === undefined ? null : promised - order.day.pack - 1 }]
  }).sort((left, right) => (right.spare ?? Infinity) - (left.spare ?? Infinity) || left.order.quantity - right.order.quantity)
  for (const { order, spare } of candidates) {
    for (let to = day + 1; to <= latestFor(op); to++) {
      const next = applied(state, shift(order, op, to))
      const moved = next.production.find((each) => each.id === order.id)!
      if (spare !== null && moved.day.pack - order.day.pack > spare) break
      const load = loadOf(next)
      const fuller = load.some((cell) => cell.hours > cell.capacity && cell.hours > (cellOf(before, cell.op, cell.day)?.hours ?? 0))
      const left = cellOf(load, op, day)!
      if (!fuller && left.hours <= left.capacity) return { order: order.id, day: to, hours: cellOf(load, op, to)!.hours, spare }
    }
  }
  return undefined
}

/** The last day a step can go to: each one behind it takes a day of the plan, too. */
export const latestFor = (op: Op): number => horizon - (ops.length - 1 - ops.indexOf(op))
/** So many days are offered at once, four of them before the one it is planned for. */
const offered = 10
export interface Option { day: number; hours: number; capacity: number; ships: number; late: number; /** The operations behind it that go along. */ follows: { op: Op; day: number }[]; /** Days these then make too full, or fuller than they are. */ full: Cell[] }
/** The days an operation could go to, and what each of them comes to: hours there, when the order ships, who then waits. */
export function optionsFor(state: State, order: ProductionOrder, op: Op): Option[] {
  const before = ops[ops.indexOf(op) - 1]
  const first = Math.max(1, order.day[op] - 4, before === undefined || isDone(order, before) ? 1 : order.day[before] + 1)
  const promised = promisedDay(state, order)
  const now = loadOf(state)
  return days.filter((day) => day >= first && day < first + offered && day <= latestFor(op)).map((day): Option => {
    const next = applied(state, shift(order, op, day))
    const forecast = plan(next)
    const { ship, order: moved } = forecast.production.find((each) => each.order.id === order.id)!
    const { hours, capacity } = cellOf(forecast.load, op, day)!
    const behind = ops.slice(ops.indexOf(op) + 1).filter((each) => moved.day[each] !== order.day[each])
    return { day, hours, capacity, ships: ship, late: promised === undefined ? 0 : Math.max(0, ship - promised), follows: behind.map((each) => ({ op: each, day: moved.day[each] })),
      full: forecast.load.filter((cell) => cell.op !== op && cell.hours > cell.capacity && cell.hours > (cellOf(now, cell.op, cell.day)?.hours ?? 0)) }
  })
}

/** Who comes to this work centre next, after this order. */
export function nextAt(state: State, op: Op, after: ProductionOrder): ProductionOrder | undefined {
  return state.production.filter((order) => order.id !== after.id && !isFinished(order) && !isDone(order, op) && !isBegun(order, op) && (order.day[op] > after.day[op] || (order.day[op] === after.day[op] && order.id > after.id)))
    .sort((left, right) => left.day[op] - right.day[op] || left.id.localeCompare(right.id))[0]
}
