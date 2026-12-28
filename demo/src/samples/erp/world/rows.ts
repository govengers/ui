// What a list shows of a row: the stored one with everything the plan knows about it. Days become
// dates here, so a view formats and never counts.
import { hoursPer, itemOf, people } from '../data/catalogue'
import { ops, type Bin, type Entry, type Item, type Notice, type Op, type ProductionOrder, type PurchaseOrder, type PurchaseStatus, type SalesOrder, type State, type Tables } from '../data/model'
import { places } from '../data/places'
import { supplierOf, totalOf } from '../rules/buying'
import { calendar, type Calendar } from '../rules/calendar'
import { claimsOn } from '../rules/allot'
import { offersFor } from '../rules/promise'
import { coverage, currentOp, isDone, isFinished, plan, round, sum, type SalesState } from '../rules/plan'
import { momentOf, useSample } from '../../sample'

/** The calendar of the visit: day 0 is the day it begins. */
export const visitCalendar = (): Calendar => calendar(momentOf(useSample().entry.now))
export const nameOf = (person: string): string => people.find((each) => each.id === person)?.name ?? person

/** The keys of `data` that are working days; everywhere else a number is a number. */
const dayKeys = new Set(['day', 'from', 'until', 'restDay'])
/** The facts of a sentence as a reader needs them: days as dates, and the names behind an item's and a supplier's id. */
export function spoken(data: Readonly<Record<string, string | number>>, { dateOf }: Calendar): Entry['data'] {
  const { item, supplier } = data
  return {
    ...Object.fromEntries(Object.entries(data).map(([key, value]) => [key, dayKeys.has(key) && typeof value === 'number' ? dateOf(value) : value])),
    ...(typeof item === 'string' ? { itemName: itemOf(item).name, unit: itemOf(item).unit } : {}),
    ...(typeof supplier === 'string' ? { supplierName: supplierOf(supplier).name } : {}),
  }
}

const contentsOf = (lines: readonly { item: string; quantity: number }[]): string => lines.map((line) => `${line.quantity} ${line.item}`).join(', ')
interface Context { tables: Tables }

export interface ShownLine { item: string; name: string; quantity: number; price: number; sum: number; made: string | null; promised: string | null }
export interface SalesRow {
  id: string; customer: string; customerName: string; contents: string; items: string[]; state: SalesState; status: SalesOrder['status']
  promised: string | null; wanted: string | null; ships: string | null
  /** A draft's: the day all of it could ship if it were confirmed now, and how many working days after the wish that is. */
  earliest: string | null; daysAfter: number
  /** Working days after the promised date; 0 when it holds. */
  daysLate: number
  /** The parts that make it late. */
  because: { item: string; name: string }[]
  total: number; by: string; lines: ShownLine[]
}
export function showSales({ tables }: Context): (order: SalesOrder) => SalesRow {
  const { dateOf } = visitCalendar()
  const forecasts = new Map(plan(tables).sales.map((each) => [each.order.id, each]))
  const date = (day: number | null | undefined): string | null => (day === null || day === undefined ? null : dateOf(day))
  return (order) => {
    const { state, ship, late, because, total } = forecasts.get(order.id)!
    const earliest = order.status === 'draft' && order.lines.length > 0 ? offersFor(tables, order.lines, null).ship : null
    return {
      id: order.id, customer: order.customer, customerName: tables.customers.find((each) => each.id === order.customer)?.name ?? '', contents: contentsOf(order.lines), items: order.lines.map((line) => line.item), state, status: order.status,
      promised: date(order.promised), wanted: date(order.wanted), ships: date(ship), daysLate: late, earliest: date(earliest), daysAfter: Math.max(0, (earliest ?? 0) - (order.wanted ?? earliest ?? 0)),
      because: because.map((item) => ({ item, name: itemOf(item).name })), total, by: nameOf(order.by),
      lines: order.lines.map((line) => ({ item: line.item, name: itemOf(line.item).name, quantity: line.quantity, price: line.price, sum: round(line.quantity * line.price), made: line.made ?? null, promised: date(line.promised) })),
    }
  }
}

export type MakingState = 'running' | 'paused' | 'waits' | 'released' | 'planned' | 'finished'
export interface Step { op: Op; planned: string; day: string; made: number; hours: number; state: 'done' | 'running' | 'paused' | 'next' | 'open'; waitsFor: { item: string; until: string }[] }
export interface ProductionRow {
  id: string; item: string; name: string; quantity: number; order: string | null; customerName: string | null; promised: string | null
  state: MakingState; op: Op | null; starts: string; ships: string; waitsFor: string[]; hours: number; steps: Step[]
}
export function showProduction({ tables }: Context): (order: ProductionOrder) => ProductionRow {
  const { dateOf } = visitCalendar()
  const forecasts = new Map(plan(tables).production.map((each) => [each.order.id, each]))
  return (order) => {
    const { day, ship, waits } = forecasts.get(order.id)!
    const op = currentOp(order)
    const sale = tables.sales.find((each) => each.id === order.order)
    const running = order.running?.op === op ? order.running : undefined
    const steps = ops.map((each): Step => ({
      op: each, planned: dateOf(order.day[each]), day: dateOf(day[each]), made: order.made[each], hours: round(order.quantity * hoursPer(order.item, each)),
      state: isDone(order, each) ? 'done' : each !== op ? 'open' : running === undefined ? 'next' : running.paused === undefined ? 'running' : 'paused',
      waitsFor: waits.filter((wait) => wait.op === each).map((wait) => ({ item: wait.part, until: dateOf(wait.until) })),
    }))
    return {
      id: order.id, item: order.item, name: itemOf(order.item).name, quantity: order.quantity, order: order.order ?? null,
      customerName: sale === undefined ? null : tables.customers.find((each) => each.id === sale.customer)?.name ?? null, promised: sale === undefined || sale.promised === null ? null : dateOf(sale.promised),
      state: isFinished(order) ? 'finished' : running?.paused !== undefined ? 'paused' : running !== undefined ? 'running' : waits.length > 0 ? 'waits' : order.released ? 'released' : 'planned',
      op: op ?? null, starts: dateOf(order.day.saw), ships: dateOf(ship), waitsFor: [...new Set(waits.map((wait) => wait.part))], hours: sum(steps, (step) => step.hours), steps,
    }
  }
}

export interface ShownPurchaseLine { item: string; name: string; quantity: number; price: number; sum: number; due: string; was: string | null; received: number; /** The price last paid. */ last: number }
export interface PurchaseRow {
  id: string; supplier: string; supplierName: string; contents: string; items: string[]; status: PurchaseStatus; overdue: number; due: string | null; total: number; by: string
  note: string | null; returned: string | null; dock: number | null; arrivedAt: string | null; announced: [string, string] | null; lines: ShownPurchaseLine[]; charges: PurchaseOrder['charges']
  /** The last day its approval helps in time: an order waits for one of its parts. */
  approveBy: string | null
}
export function showPurchase({ tables }: Context): (order: PurchaseOrder) => PurchaseRow {
  const { dateOf } = visitCalendar()
  return (order) => {
    const first = order.lines.length === 0 ? null : Math.min(...order.lines.map((line) => line.due))
    const needed = order.status !== 'approval' ? [] : order.lines.flatMap((line) => {
      const { firstShort } = coverage(tables, line.item)
      const lead = itemOf(line.item).lead ?? 0
      // What it cannot bring in time any more is no reason to hurry.
      return firstShort === null || firstShort < lead ? [] : [firstShort - lead]
    })
    return {
      id: order.id, supplier: order.supplier, supplierName: supplierOf(order.supplier).name, contents: order.lines.length > 0 ? contentsOf(order.lines) : order.charges.map((charge) => charge.text).join(', '), items: order.lines.map((line) => line.item),
      status: order.status, overdue: order.status === 'ordered' && first !== null && first < 0 ? -first : 0, due: first === null ? null : dateOf(first), total: totalOf(order), by: nameOf(order.by),
      note: order.note ?? null, returned: order.returned ?? null, dock: order.dock ?? null, arrivedAt: order.arrivedAt ?? null, announced: order.announced ?? null, charges: order.charges,
      lines: order.lines.map((line) => ({ item: line.item, name: itemOf(line.item).name, quantity: line.quantity, price: line.price, sum: round(line.quantity * line.price), due: dateOf(line.due), was: line.was === undefined ? null : dateOf(line.was), received: line.received ?? 0, last: itemOf(line.item).cost })),
      approveBy: needed.length === 0 ? null : dateOf(Math.min(...needed)),
    }
  }
}

export interface ItemRow { id: string; name: string; unit: Item['unit']; inStock: number; hall: number; dockside: number; inspection: number; reserved: number; free: number; onOrder: number; lastsUntil: string | null; safety: number; value: number; made: boolean
  /** The places it lies in. */
  places: string[]
  /** The next working days, today first: enough, less than the safety stock, or not enough. */
  outlook: ('enough' | 'low' | 'short')[]
}
export function showItem({ tables }: Context): (item: Item) => ItemRow {
  const { dateOf } = visitCalendar()
  const state: State = tables
  return (item) => {
    const cover = coverage(state, item.id)
    const own = state.bins.filter((bin) => bin.item === item.id)
    const free = own.filter((bin) => bin.state === 'free')
    const [hall, inStock] = [sum(free.filter((bin) => bin.warehouse === 'hall2'), (bin) => bin.quantity), sum(free, (bin) => bin.quantity)]
    const reserved = sum(cover.demands, (demand) => demand.quantity)
    return {
      id: item.id, name: item.name, unit: item.unit, inStock, hall, dockside: round(inStock - hall), inspection: sum(own, (bin) => bin.quantity) - inStock, reserved, free: Math.max(0, round(inStock - reserved)),
      onOrder: sum(cover.supplies, (supply) => supply.quantity), lastsUntil: cover.firstShort === null ? null : dateOf(cover.firstShort - 1), safety: item.safety, value: sum(own, (bin) => bin.quantity * item.cost), made: item.supplier === undefined,
      places: own.map((bin) => bin.id).sort(), outlook: cover.balance.map((left) => (left < 0 ? 'short' : left < item.safety ? 'low' : 'enough')),
    }
  }
}

export interface BinRow extends Omit<Bin, 'since'> {
  name: string; unit: Item['unit']; since: string; aisle: string; bay: number; level: number; value: number
  /** Who gets it: a production or a sales order. */
  claims: { order: string; quantity: number; day: string }[]
  /** What was measured, while it waits for its release. */
  measured: { value: number; lower: number; upper: number; at: string } | null
}
export function showBin({ tables }: Context): (bin: Bin) => BinRow {
  const { dateOf } = visitCalendar()
  return (bin) => {
    const place = places.find((each) => each.id === bin.id)!
    const item = itemOf(bin.item)
    const lot = bin.state === 'inspection' ? tables.inspections.find((each) => each.bin === bin.id) : undefined
    return {
      ...bin, since: dateOf(bin.since), name: item.name, unit: item.unit, aisle: place.aisle, bay: place.bay, level: place.level, value: round(bin.quantity * item.cost),
      claims: claimsOn(tables, bin).map((claim) => ({ ...claim, day: dateOf(claim.day) })), measured: lot === undefined ? null : { value: lot.measured, lower: lot.lower, upper: lot.upper, at: lot.measuredAt },
    }
  }
}

export interface HistoryRow extends Entry { byName: string }
export function showHistory(): (entry: Entry) => HistoryRow {
  const days = visitCalendar()
  return (entry) => ({ ...entry, data: spoken(entry.data, days), byName: nameOf(entry.by) })
}

export interface NoticeRow extends Notice {
  byName: string | null
  /** Its order still waits for a yes, and the last day (`2027-01-19`) that one helps in time. */
  open: boolean
  due: string | null
}
export function showNotice(context: Context): (notice: Notice) => NoticeRow {
  return (notice) => {
    const order = context.tables.purchases.find(({ id, status }) => id === notice.order && status === 'approval')
    return { ...notice, byName: notice.by === null ? null : nameOf(notice.by), open: order !== undefined, due: order === undefined ? null : showPurchase(context)(order).approveBy?.slice(0, 10) ?? null }
  }
}
