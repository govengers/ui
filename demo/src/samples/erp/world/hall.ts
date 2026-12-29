// What the views of production read beside the list of orders: the hall by days, the days an operation
// could go to, and one order as whoever stands at the machine needs it.
import { buildable, claimedBefore } from '../commands/floor'
import { bomOf, centres, itemOf } from '../data/catalogue'
import { frames, type Frame } from '../data/frames'
import { ops, type Op, type ProductionOrder, type State, type Tables } from '../data/model'
import { nextAt, notReleasable, optionsFor, reliefFor } from '../rules/hall'
import { coverage, days, isDone, isFinished, loadOf, plan, round, sum, type Cell } from '../rules/plan'
import { picks } from '../rules/stock'
import { notFound } from '../../../fake/query'
import { showProduction, visitCalendar, type ProductionRow, type Step } from './rows'

interface Context { tables: Tables }

/** What can be done about a day that is too full: this order waits until then. `spare`: days it still has before its customer waits, null for stock. */
export interface ShownRelief { order: string; day: string; hours: number; spare: number | null }
export interface Overload { op: Op; day: string; hours: number; capacity: number; over: number; relief: ShownRelief | null }
export interface Crowded extends Omit<Overload, 'relief'> { orders: string[] }
export interface Leaving { id: string; customer: string; /** What the house calls them: the first word of the name. */ short: string; day: string; ships: string; late: number; /** Everything in it is packed. */ ready: boolean; /** The production orders it waits for. */ made: string[] }
export interface Board {
  /** Working days, today first. */
  days: string[]
  /** Running or planned, and how many of them wait for a part. */
  orders: number; waiting: number
  overloads: Overload[]
  /** The days that will be too full once the orders that wait have their parts, where the plan itself has room: the fullest first, with the orders that come to it then. */
  crowded: Crowded[]
  /** What leaves the house and when it was promised, each customer order once per date. */
  promises: Leaving[]
  /** Orders that start within two days and have their first parts: the hall does not know of them yet. */
  release: string[]
}
export function board({ tables }: Context): Board {
  const { dateOf, span } = visitCalendar()
  const { load, production, sales } = plan(tables)
  const open = production.filter(({ order }) => !isFinished(order))
  const really = new Map(production.map(({ order, day }) => [order.id, day]))
  const isFull = (cell: Cell): boolean => cell.hours > cell.capacity
  const plannedAs = ({ op, day }: Cell): Cell => load.find((other) => other.op === op && other.day === day)!
  const crowded = loadOf(tables, (order) => really.get(order.id)!).filter((cell) => isFull(cell) && !isFull(plannedAs(cell))).sort((left, right) => (right.hours - right.capacity) - (left.hours - left.capacity))
  const shown = (cell: Cell): Omit<Overload, 'relief'> => ({ op: cell.op, day: dateOf(cell.day), hours: cell.hours, capacity: cell.capacity, over: round(cell.hours - cell.capacity) })
  return {
    days: days.map(dateOf),
    orders: open.length, waiting: open.filter(({ waits }) => waits.length > 0).length,
    overloads: load.filter(isFull).sort((left, right) => left.day - right.day).map((cell) => {
      const relief = reliefFor(tables, cell)
      return { ...shown(cell), relief: relief === undefined ? null : { ...relief, day: dateOf(relief.day) } }
    }),
    crowded: crowded.map((cell) => ({ ...shown(cell), orders: cell.orders.filter((id) => !plannedAs(cell).orders.includes(id)) })),
    promises: sales.filter(({ order }) => order.status === 'confirmed').flatMap(({ order, trucks }) => {
      const customer = tables.customers.find((each) => each.id === order.customer)?.name ?? ''
      // Two deliveries are two dates; what comes from stock goes with the first.
      return trucks.filter(({ gone }) => !gone).map(({ wish: day, ship, ready }): Leaving => ({ id: order.id, customer, short: customer.split(' ')[0]!, day: dateOf(day), ships: dateOf(ship), late: span(day, ship), ready, made: order.lines.filter((line) => line.made !== undefined && !line.gone && (line.promised ?? order.promised ?? 0) === day).map((line) => line.made!) }))
    }),
    release: open.filter(({ order }) => notReleasable(tables, order) === undefined).map(({ order }) => order.id),
  }
}

const orderOf = (state: State, id: string): ProductionOrder => state.production.find((order) => order.id === id) ?? notFound()

export interface MoveOption { day: string; hours: number; capacity: number; ships: string; late: number; follows: { op: Op; day: string }[]; /** What goes along makes these days too full. */ full: { op: Op; day: string; over: number }[] }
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
    options: optionsFor(tables, order, operation).map((option) => ({ ...option, day: dateOf(option.day), ships: dateOf(option.ships), late: span(option.ships - option.late, option.ships), follows: option.follows.map((each) => ({ op: each.op, day: dateOf(each.day) })), full: option.full.map((cell) => ({ op: cell.op, day: dateOf(cell.day), over: round(cell.hours - cell.capacity) })) })),
  }
}

/** A part an operation takes, and the places to fetch it from, the oldest lot first. */
export interface Need { item: string; name: string; unit: string; per: number; /** For what is still to make; for all of it once it is built in. */ quantity: number
  /** Still in the racks, at the work centre since this morning, or built in. */
  at: 'racks' | 'centre' | 'used'
  places: { id: string; quantity: number }[]
  /** What is not in the racks, and the day it is: of what is on order, or if it were ordered today. */
  missing: number; until: string | null; ordered: boolean
  /** Later than the step is planned for. */
  late: boolean
}
export interface MakingStep extends Step {
  /** People or machines that work on it side by side. */
  stations: number
  needs: Need[]
  /** Pieces that were spoiled here or later on: each took the parts of this step a second time. */
  scrapped: number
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
    const scrapped = scrappedFrom(context, order, step.op)
    const after = nextAt(tables, step.op, order)
    return {
      ...step, stations: centres.find((centre) => centre.op === step.op)!.hours / 8, scrapped, needs: needsOf(tables, order, step.op, scrapped, dateOf), enough: pieces, short: short === undefined ? null : itemOf(short).name,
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

/** What was reported as scrap at this step and at those after it. */
function scrappedFrom({ tables }: Context, { id }: ProductionOrder, op: Op): number {
  return sum(tables.history.filter(({ kind, records, data }) => kind === 'reported' && records.includes(id) && ops.indexOf(data['op'] as Op) >= ops.indexOf(op)), ({ data }) => Number(data['scrap'] ?? 0))
}

function needsOf(state: State, order: ProductionOrder, op: Op, scrapped: number, dateOf: (day: number) => string): Need[] {
  return bomOf(order.item).filter((line) => line.op === op).map((line) => {
    const { name, unit } = itemOf(line.part)
    const quantity = round(line.per * (isDone(order, op) ? order.quantity + scrapped : order.quantity - order.made[op]))
    const cover = coverage(state, line.part)
    const own = cover.demands.find((demand) => demand.order === order.id && demand.op === op)
    const about = { item: line.part, name, unit, per: line.per, quantity }
    // Without a claim it is today's work, whose parts were set aside this morning, or it is built in.
    if (own === undefined) return { ...about, at: isDone(order, op) ? 'used' : 'centre', places: [], missing: 0, until: null, ordered: true, late: false }
    const before = claimedBefore(cover, order, op)
    const here = Math.min(own.quantity, Math.max(0, round(cover.stock - before)))
    const missing = round(own.quantity - here)
    return {
      ...about, at: 'racks', places: picks(state.bins, line.part, here, before).map(({ bin, quantity: from }) => ({ id: bin.id, quantity: from })), missing, until: missing === 0 ? null : dateOf(own.covered),
      ordered: before + own.quantity <= round(cover.stock + sum(cover.supplies, (supply) => supply.quantity)), late: own.covered > own.need,
    }
  })
}
