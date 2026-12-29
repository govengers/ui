// The plan: which part covers which operation, when every order is through the hall, when it ships.
// Pure: it runs over the whole state after every change, so no view keeps a figure of its own.
import { bomOf, centres, hoursPer, items, itemOf } from '../data/catalogue'
import { ops, type Op, type ProductionOrder, type SalesOrder, type SalesStatus, type State } from '../data/model'
import { inHall } from '../data/places'

export const round = (value: number): number => Math.round(value * 100) / 100
export const sum = <Row>(rows: readonly Row[], of: (row: Row) => number): number => round(rows.reduce((total, row) => total + of(row), 0))
/** Working days the plan looks ahead, today not counted. */
export const horizon = 20
export const days: readonly number[] = Array.from({ length: horizon + 1 }, (_, day) => day)

/** What an order needs of a part and when. `covered` is the day the part is there for it: 0 is in stock. */
export interface Demand { order: string; op: Op; need: number; quantity: number; covered: number }
export interface Supply { source: string; day: number; quantity: number }
export interface Coverage {
  item: string; stock: number; demands: Demand[]; supplies: Supply[]
  /** What is left at the end of each day; below zero something waits. */
  balance: number[]
  lowest: number; firstShort: number | null; short: number
}

export const isDone = (order: ProductionOrder, op: Op): boolean => order.made[op] >= order.quantity
export const isFinished = (order: ProductionOrder): boolean => isDone(order, 'pack')
/** The operation that comes next, or runs. */
export const currentOp = (order: ProductionOrder): Op | undefined => ops.find((op) => !isDone(order, op))

/** Does what lies there count? The hall can only use what is in the hall; a bench that is finished ships from either building. */
export const counts = (item: string, bin: Pick<State['bins'][number], 'warehouse' | 'state'>): boolean => bin.state === 'free' && (bin.warehouse === 'hall2' || itemOf(item).supplier === undefined)

/** What is free where it is needed, plus what is announced, minus what is needed. Parts of operations up to today are issued already. */
export function coverage(state: State, item: string): Coverage {
  const stock = sum(state.bins.filter((bin) => bin.item === item && counts(item, bin)), (bin) => bin.quantity)
  const supplies: Supply[] = [
    ...state.purchases.filter(({ status }) => status === 'ordered' || status === 'arrived').flatMap((order) => order.lines.filter((line) => line.item === item)
      // What is overdue is expected tomorrow, not counted on for today.
      .map((line) => ({ source: order.id, day: order.status === 'ordered' && line.due < 0 ? 1 : line.due, quantity: round(line.quantity - (line.received ?? 0)) }))),
    ...state.transfers.filter((transfer) => transfer.item === item && !transfer.done && inHall(transfer.to)).map(({ id, due, quantity }) => ({ source: id, day: due, quantity })),
  ].sort((left, right) => left.day - right.day)

  const made = state.production.flatMap((order) => bomOf(order.item).filter((line) => line.part === item && order.day[line.op] > 0 && !isDone(order, line.op))
    .map((line) => ({ order: order.id, op: line.op, need: order.day[line.op], quantity: round(line.per * (order.quantity - order.made[line.op])), covered: 0, last: order.order === undefined })))
  const sold = state.sales.filter(({ status }) => status === 'confirmed').flatMap((order) => order.lines.filter((line) => line.item === item && line.made === undefined && !line.gone)
    .map((line) => ({ order: order.id, op: 'pack' as Op, need: line.promised ?? order.promised ?? 0, quantity: line.quantity, covered: 0, last: false })))
  // Whoever needs it first gets it first; what is made for stock comes after every customer.
  const demands = [...made, ...sold].sort((left, right) => Number(left.last) - Number(right.last) || left.need - right.need || left.order.localeCompare(right.order)).map(({ last: _, ...demand }) => demand)
  const lead = itemOf(item).lead ?? 0
  let claimed = 0
  for (const demand of demands) {
    claimed = round(claimed + demand.quantity)
    let have = stock
    if (have >= claimed) continue
    // Nothing on order covers it: ordered today, it is here after the lead time.
    demand.covered = lead
    for (const supply of supplies) {
      have = round(have + supply.quantity)
      if (have >= claimed) { demand.covered = supply.day; break }
    }
  }

  const balance = days.map((day) => round(stock + sum(supplies.filter((supply) => supply.day <= day), (supply) => supply.quantity) - sum(demands.filter((demand) => demand.need <= day), (demand) => demand.quantity)))
  const lowest = Math.min(...balance)
  const firstShort = balance.findIndex((value) => value < 0)
  return { item, stock, demands, supplies, balance, lowest, firstShort: firstShort < 0 ? null : firstShort, short: Math.max(0, -lowest) }
}

export interface Wait { part: string; op: Op; until: number }
/** A production order as it will really go: the day of each operation once its parts are there. */
export interface Forecast { order: ProductionOrder; day: Record<Op, number>; ship: number; waits: Wait[] }
export type SalesState = Exclude<SalesStatus, 'confirmed'> | 'ready' | 'late' | 'inProduction' | 'planned'
export interface Load { wish: number; ship: number; /** Packed, all of it: it could leave today. */ ready: boolean; /** It has left. */ gone: boolean }
export interface OrderForecast {
  order: SalesOrder; state: SalesState; ship: number | null
  /** Working days after the promised date. */
  late: number
  /** The day that was promised for what is late the most: an order that leaves with two trucks has two. */
  wish: number
  /** What leaves together: one day that was promised, and the day it will be. An order that was split has two, and each leaves when its own goods are ready. */
  trucks: Load[]
  /** The parts that are, each on its own, reason enough for being late. */
  because: string[]
  total: number
}
export interface Cell { op: Op; day: number; hours: number; capacity: number; orders: string[] }
export interface Plan { coverage: Coverage[]; production: Forecast[]; sales: OrderForecast[]; load: Cell[] }

/** Each operation on its day, but not before its parts are there and the one before it is done. */
function daysWith(order: ProductionOrder, waits: readonly Wait[]): Record<Op, number> {
  const day = { ...order.day }
  let before = -Infinity
  for (const op of ops) before = day[op] = Math.max(order.day[op], before + 1, ...waits.filter((wait) => wait.op === op).map((wait) => wait.until))
  return day
}
/** An order leaves the working day after it is packed; what is packed can leave today. */
const shipOf = (order: ProductionOrder, day: Record<Op, number>): number => (isFinished(order) ? 0 : day.pack + 1)

/** The hours each work centre has on each day, by the days that are planned or by those of `on`. What was made ahead of its day takes none of it. */
export const loadOf = (state: State, on: (order: ProductionOrder) => Record<Op, number> = (order) => order.day): Cell[] => centres.flatMap(({ op, hours: capacity }) => days.map((day): Cell => {
  const here = state.production.filter((order) => on(order)[op] === day && !(day > 0 && isDone(order, op)))
  return { op, day, hours: sum(here, (order) => order.quantity * hoursPer(order.item, op)), capacity, orders: here.map((order) => order.id) }
}))

export function plan(state: State): Plan {
  const cover = items.filter((item) => item.supplier !== undefined).map((item) => coverage(state, item.id))
  const waiting = new Map<string, Wait[]>()
  const lineCover = new Map<string, number>()
  for (const { item, demands } of cover) {
    for (const { order, op, need, covered } of demands) {
      lineCover.set(`${order} ${item}`, covered)
      if (covered > need) waiting.set(order, [...(waiting.get(order) ?? []), { part: item, op, until: covered }])
    }
  }

  const production = state.production.map((order): Forecast => {
    const waits = waiting.get(order.id) ?? []
    const day = daysWith(order, waits)
    return { order, day, ship: shipOf(order, day), waits }
  })
  const byId = new Map(production.map((each) => [each.order.id, each]))

  const sales = state.sales.map((order): OrderForecast => {
    const total = sum(order.lines, (line) => line.quantity * line.price)
    const promised = order.promised ?? 0
    if (order.status === 'draft' || order.status === 'cancelled') return { order, state: order.status, ship: null, late: 0, wish: promised, trucks: [], because: [], total }
    if (order.status === 'shipped') return { order, state: 'shipped', ship: promised, late: 0, wish: promised, trucks: [{ wish: promised, ship: promised, ready: false, gone: true }], because: [], total }
    const because = new Set<string>()
    const trucks: Load[] = []
    /** Puts a line on its truck: it leaves with the last of what is on it. */
    const load = (wish: number, day: number, ready: boolean, gone = false): void => {
      const truck = trucks.find((each) => each.wish === wish && each.gone === gone)
      if (truck === undefined) trucks.push({ wish, ship: Math.max(wish, day), ready, gone })
      else Object.assign(truck, { ship: Math.max(truck.ship, day), ready: truck.ready && ready })
    }
    let ship = promised
    let [late, missed] = [0, promised]
    let started = false
    for (const line of order.lines) {
      const wish = line.promised ?? promised
      if (line.gone) {
        load(wish, wish, false, true)
        continue
      }
      const made = line.made === undefined ? undefined : byId.get(line.made)
      if (made === undefined) {
        const covered = lineCover.get(`${order.id} ${line.item}`) ?? 0
        load(wish, covered, covered <= 0)
        ship = Math.max(ship, covered)
        if (covered - wish > late) [late, missed] = [covered - wish, wish]
        if (covered > wish) because.add(line.item)
        continue
      }
      load(wish, made.ship, isFinished(made.order))
      started ||= made.order.made.saw > 0
      ship = Math.max(ship, made.ship)
      if (made.ship - wish > late) [late, missed] = [made.ship - wish, wish]
      for (const wait of made.waits) if (shipOf(made.order, daysWith(made.order, [wait])) > wish) because.add(wait.part)
    }
    return { order, state: late > 0 ? 'late' : trucks.some((truck) => truck.ready) ? 'ready' : started ? 'inProduction' : 'planned', ship, late, wish: missed, trucks: trucks.sort((left, right) => left.wish - right.wish || Number(right.gone) - Number(left.gone)), because: late > 0 ? [...because] : [], total }
  })

  return { coverage: cover, production, sales, load: loadOf(state) }
}

/** The orders that ship after their promised date, the earliest promise first, and what they are worth. */
export function lateOrders({ sales }: Plan): { orders: OrderForecast[]; total: number } {
  const orders = sales.filter((each) => each.late > 0).sort((left, right) => (left.order.promised ?? 0) - (right.order.promised ?? 0) || left.order.id.localeCompare(right.order.id))
  return { orders, total: sum(orders, (each) => each.total) }
}
