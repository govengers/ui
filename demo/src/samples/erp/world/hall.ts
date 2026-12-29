// What the views of production read beside the list of orders: the hall by days, the days an operation
// could go to, and one order as whoever stands at the machine needs it.
import { buildable } from '../commands/floor'
import { bomOf, centres, itemOf } from '../data/catalogue'
import { frames, type Frame } from '../data/frames'
import { ops, type Op, type ProductionOrder, type State, type Tables } from '../data/model'
import { nextAt, notReleasable, optionsFor, reliefFor } from '../rules/hall'
import { coverage, days, isFinished, plan, round, sum } from '../rules/plan'
import { notFound } from '../../../fake/query'
import { showProduction, visitCalendar, type ProductionRow, type Step } from './rows'

interface Context { tables: Tables }

/** What can be done about a day that is too full: this order waits until then. `spare`: days it still has before its customer waits, null for stock. */
export interface ShownRelief { order: string; day: string; hours: number; spare: number | null }
export interface Overload { op: Op; day: string; hours: number; capacity: number; over: number; relief: ShownRelief | null }
export interface Leaving { id: string; customer: string; /** What the house calls them: the first word of the name. */ short: string; day: string; ships: string; late: number; /** Everything in it is packed. */ ready: boolean; /** The production orders it waits for. */ made: string[] }
export interface Board {
  /** Working days, today first. */
  days: string[]
  /** Running or planned, and how many of them wait for a part. */
  orders: number; waiting: number
  overloads: Overload[]
  /** What leaves the house and when it was promised, each customer order once per date. */
  promises: Leaving[]
  /** Orders that start within two days and have their first parts: the hall does not know of them yet. */
  release: string[]
}
export function board({ tables }: Context): Board {
  const { dateOf, span } = visitCalendar()
  const { load, production, sales } = plan(tables)
  const open = production.filter(({ order }) => !isFinished(order))
  return {
    days: days.map(dateOf),
    orders: open.length, waiting: open.filter(({ waits }) => waits.length > 0).length,
    overloads: load.filter((cell) => cell.hours > cell.capacity).sort((left, right) => left.day - right.day).map((cell) => {
      const relief = reliefFor(tables, cell)
      return { op: cell.op, day: dateOf(cell.day), hours: cell.hours, capacity: cell.capacity, over: round(cell.hours - cell.capacity), relief: relief === undefined ? null : { ...relief, day: dateOf(relief.day) } }
    }),
    promises: sales.filter(({ order }) => order.status === 'confirmed').flatMap(({ order, state, ship, late, wish }) => {
      const customer = tables.customers.find((each) => each.id === order.customer)?.name ?? ''
      // Two deliveries are two dates; what comes from stock goes with the first.
      const dates = [...new Set(order.lines.map((line) => line.promised ?? order.promised ?? 0))].sort((left, right) => left - right)
      return dates.map((day): Leaving => ({ id: order.id, customer, short: customer.split(' ')[0]!, day: dateOf(day), ships: dateOf(ship ?? day), late: span(wish, wish + late), ready: state === 'ready', made: order.lines.filter((line) => line.made !== undefined && (line.promised ?? order.promised ?? 0) === day).map((line) => line.made!) }))
    }),
    release: open.filter(({ order }) => notReleasable(tables, order) === undefined).map(({ order }) => order.id),
  }
}

const orderOf = (state: State, id: string): ProductionOrder => state.production.find((order) => order.id === id) ?? notFound()

export interface MoveOption { day: string; hours: number; capacity: number; ships: string; late: number; follows: { op: Op; day: string }[] }
export interface Moves {
  id: string; op: Op
  /** Where it is planned now, and the day its parts are there when that is later. */
  now: string; partsOn: string | null
  options: MoveOption[]
}
export function moves({ tables }: Context, { id = '', op = '' }: { id?: string | undefined; op?: string | undefined }): Moves {
  const { dateOf, span } = visitCalendar()
  const order = orderOf(tables, id)
  const operation = ops.find((each) => each === op) ?? notFound()
  const waits = plan(tables).production.find((each) => each.order.id === id)!.waits.filter((wait) => wait.op === operation)
  return {
    id, op: operation, now: dateOf(order.day[operation]), partsOn: waits.length === 0 ? null : dateOf(Math.max(...waits.map((wait) => wait.until))),
    options: optionsFor(tables, order, operation).map((option) => ({ ...option, day: dateOf(option.day), ships: dateOf(option.ships), late: span(option.ships - option.late, option.ships), follows: option.follows.map((each) => ({ op: each.op, day: dateOf(each.day) })) })),
  }
}

/** A part an operation takes, and the places to fetch it from, the oldest lot first. */
export interface Need { item: string; name: string; unit: string; per: number; quantity: number; places: { id: string; quantity: number }[]
  /** What is not in the racks, and the day it is: of what is on order, or if it were ordered today. */
  missing: number; until: string | null; ordered: boolean
  /** Later than the step is planned for. */
  late: boolean
}
export interface MakingStep extends Step {
  /** People or machines that work on it side by side. */
  stations: number
  needs: Need[]
  /** Pieces the parts at hand are enough for, those already made included, and the part that sets the limit. */
  enough: number; short: string | null
  /** Who comes to this work centre after it. */
  then: { id: string; name: string; quantity: number; day: string } | null
}
export interface Making {
  row: ProductionRow
  steps: MakingStep[]
  running: { op: Op; since: string; paused: { at: string; reason: string } | null; /** Ms it stood still, pauses that are over. */ rested: number } | null
  frame: Frame
  releasable: boolean
  /** Whether its customer order can leave, null for stock. */
  saleReady: boolean | null
}
export function making(context: Context, { id = '' }: { id?: string | undefined }): Making | null {
  const { tables } = context
  const order = tables.production.find((each) => each.id === id)
  if (order === undefined) return null
  const { dateOf } = visitCalendar()
  const row = showProduction(context)(order)
  const steps = row.steps.map((step): MakingStep => {
    const { pieces, short } = buildable(tables, order, step.op)
    const after = nextAt(tables, step.op, order)
    return {
      ...step, stations: centres.find((centre) => centre.op === step.op)!.hours / 8, needs: needsOf(tables, order, step.op, dateOf), enough: pieces, short: short === undefined ? null : itemOf(short).name,
      then: after === undefined ? null : { id: after.id, name: itemOf(after.item).name, quantity: after.quantity, day: dateOf(after.day[step.op]) },
    }
  })
  const { running } = order
  const sale = plan(tables).sales.find((each) => each.order.id === order.order)
  return {
    row, steps, saleReady: sale === undefined ? null : sale.state === 'ready' || sale.state === 'shipped', frame: frames[order.item]!, releasable: notReleasable(tables, order) === undefined,
    running: running === undefined ? null : { op: running.op, since: running.since, paused: running.paused ?? null, rested: running.rested ?? 0 },
  }
}

function needsOf(state: State, order: ProductionOrder, op: Op, dateOf: (day: number) => string): Need[] {
  return bomOf(order.item).filter((line) => line.op === op).map((line) => {
    const { name, unit } = itemOf(line.part)
    const quantity = round(line.per * order.quantity)
    const { demands, stock, supplies } = coverage(state, line.part)
    const at = demands.findIndex((demand) => demand.order === order.id && demand.op === op)
    const own = demands[at]
    // Without a claim it is today's work: its parts were set aside this morning.
    const before = own === undefined ? 0 : sum(demands.slice(0, at), (demand) => demand.quantity)
    const here = own === undefined ? quantity : Math.min(own.quantity, Math.max(0, round(stock - before)))
    const missing = own === undefined ? 0 : round(own.quantity - here)
    return {
      item: line.part, name, unit, per: line.per, quantity, places: placesFor(state, line.part, before, here), missing, until: own === undefined || missing === 0 ? null : dateOf(own.covered),
      ordered: own !== undefined && before + own.quantity <= round(stock + sum(supplies, (supply) => supply.quantity)), late: own !== undefined && own.covered > own.need,
    }
  })
}
/** From which places so much is taken when others take theirs first. */
function placesFor(state: State, item: string, before: number, quantity: number): Need['places'] {
  const places: Need['places'] = []
  let skip = before
  let left = quantity
  for (const bin of state.bins.filter((each) => each.item === item && each.warehouse === 'hall2' && each.state === 'free').sort((one, other) => one.since - other.since)) {
    const rest = round(bin.quantity - Math.min(skip, bin.quantity))
    skip = round(Math.max(0, skip - bin.quantity))
    const taken = Math.min(left, rest)
    if (taken > 0) places.push({ id: bin.id, quantity: taken })
    left = round(left - taken)
  }
  return places
}
