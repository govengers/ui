// What a list shows of a row: the stored one with everything the plan knows about it. Days become
// dates here, so a view formats and never counts.
import { hoursPer, itemOf, language, onTime, people } from '../data/catalogue'
import { ops, type Bin, type Charge, type Entry, type Item, type Op, type ProductionOrder, type PurchaseLine, type PurchaseOrder, type PurchaseStatus, type SalesOrder, type State, type Supplier, type Tables } from '../data/model'
import { places } from '../data/places'
import { billedOf, supplierOf, totalOf, withToday } from '../rules/buying'
import { calendar, type Calendar } from '../rules/calendar'
import { claimsOn } from '../rules/allot'
import { delayedBy } from '../rules/incoming'
import { measuredIn } from '../rules/stock'
import { offersFor, ordered } from '../rules/promise'
import { counts, coverage, currentOp, isDone, isFinished, plan, round, sum, type OrderForecast, type SalesState } from '../rules/plan'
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

const contentsOf = (lines: readonly { item: string; quantity: number }[]): string => ordered(lines.map(({ item, quantity }) => ({ item, quantity }))).map((same) => `${sum(same, (line) => line.quantity)} ${same[0].item}`).join(', ')
interface Context { tables: Tables }

/** What leaves together: the day that was promised, the day it will be. */
export interface Truck { promised: string; ships: string; /** Days after the promise. */ late: number; /** Packed: it could leave today. */ ready: boolean; /** It has left. */ gone: boolean }
/** The one delivery an order is asked about: the one that is late the most, else the one that could leave now, else the last. Its two days belong together. */
export function oneOf({ late, wish, ship, order, trucks }: Pick<OrderForecast, 'late' | 'wish' | 'ship' | 'order' | 'trucks'>): { promised: number | null | undefined; ships: number | null } {
  const packed = trucks.find(({ ready }) => ready)
  return late > 0 ? { promised: wish, ships: wish + late } : packed && trucks.length > 1 ? { promised: packed.wish, ships: packed.ship } : { promised: order.promised, ships: ship }
}
export const trucksOf = ({ trucks }: Pick<OrderForecast, 'trucks'>, { dateOf, span }: Calendar): Truck[] => trucks.map(({ wish, ship, ready, gone }) => ({ promised: dateOf(wish), ships: dateOf(ship), late: span(wish, ship), ready, gone }))

export interface ShownLine { item: string; name: string; quantity: number; price: number; sum: number; /** The production orders it comes from; none for goods from stock. */ made: string[]; promised: string | null; /** It has left with the first of two deliveries. */ gone: boolean }
export interface SalesRow {
  id: string; customer: string; customerName: string; /** Their number for it. */ reference: string | null; contents: string; /** The names of what is in it and its numbers, as somebody types them. */ goods: string; items: string[]; state: SalesState; status: SalesOrder['status']
  promised: string | null; wanted: string | null; /** Or shipped: the day it left. */ ships: string | null
  /** A draft's: the day all of it could ship if it were confirmed now, and how many days after the wish that is. */
  earliest: string | null; daysAfter: number
  /** When it was shipped or called off. */
  closedAt: string | null
  /** Days after the promised one, of what has left, too; 0 when it holds. Days of the calendar: both dates stand beside it, and the customer counts them. */
  daysLate: number
  /** One of them, or two where it was split. */
  trucks: Truck[]
  /** The parts that make it late. */
  because: { item: string; name: string }[]
  total: number; by: string; lines: ShownLine[]
}
/** "SO-4121" is also said, and typed, as "SO 4121" and "SO4121". */
const typed = (number: string): string[] => (/[-/ ]/.test(number) ? [number.replaceAll(/[-/]/g, ' '), number.replaceAll(/[-/ ]/g, '')] : [])
export function showSales({ tables }: Context): (order: SalesOrder) => SalesRow {
  const calendar = visitCalendar()
  const { dateOf, dayOf, span } = calendar
  const forecasts = new Map(plan(tables).sales.map((each) => [each.order.id, each]))
  const date = (day: number | null | undefined): string | null => (day === null || day === undefined ? null : dateOf(day))
  const closed = new Map(tables.history.filter(({ kind }) => kind === 'shipped' || kind === 'cancelled').flatMap(({ at, records }) => records.map((id) => [id, at])))
  return (order) => {
    const forecast = forecasts.get(order.id)!
    const { state, late, wish, trucks, because, total } = forecast
    const one = oneOf(forecast)
    const closedAt = (order.status === 'shipped' || order.status === 'cancelled') && closed.get(order.id) || null
    // Once it has left that is the day: the plan knows of what is over only what was promised.
    const left = order.status === 'shipped' && closedAt !== null ? dayOf(closedAt) : null
    const earliest = order.status === 'draft' && order.lines.length > 0 ? offersFor(tables, order.lines, null).ship : null
    return {
      id: order.id, customer: order.customer, customerName: tables.customers.find((each) => each.id === order.customer)?.name ?? '', reference: order.reference ?? null,
      contents: contentsOf(order.lines), goods: [...order.lines.flatMap(({ item }) => { const { name } = itemOf(item); return [name, name.replaceAll('×', 'x'), name.replaceAll(' × ', 'x')] }), ...typed(order.id), ...typed(order.reference ?? '')].join(', '), items: order.lines.map((line) => line.item), state, status: order.status,
      promised: date(one.promised), wanted: date(order.wanted), ships: date(left ?? one.ships), closedAt, daysLate: left === null ? span(wish, wish + late) : span(order.promised ?? 0, left), earliest: date(earliest), daysAfter: earliest === null || order.wanted === null ? 0 : span(order.wanted, earliest),
      trucks: trucksOf({ trucks }, calendar), because: because.map((item) => ({ item, name: itemOf(item).name })), total, by: nameOf(order.by),
      lines: ordered(order.lines).map((same) => {
        const [{ item, price, promised, gone = false }] = same
        const quantity = sum(same, (line) => line.quantity)
        return { item, name: itemOf(item).name, quantity, price, sum: round(quantity * price), made: same.flatMap((line) => line.made ?? []), promised: date(promised), gone }
      }),
    }
  }
}

/** Where an order stands, whether its parts are there or not. */
export const stages = ['running', 'paused', 'released', 'planned', 'finished'] as const
export type MakingState = (typeof stages)[number] | 'waits'
export interface Step { op: Op; planned: string; day: string; made: number; hours: number; state: 'done' | 'running' | 'paused' | 'next' | 'open'; waitsFor: { item: string; until: string }[] }
export interface ProductionRow {
  id: string; product: string; name: string; quantity: number; order: string | null; customerName: string | null; promised: string | null
  /** The one word for it: one that nobody works on and that waits for a part `waits`. */
  state: MakingState; stage: (typeof stages)[number]; parts: 'waits' | 'there'; op: Op | null; starts: string; ships: string
  /** Days it ships after its promise, weekends and all. */
  daysLate: number
  released: boolean; waitsFor: string[]; hours: number; steps: Step[]
}
export function showProduction({ tables }: Context): (order: ProductionOrder) => ProductionRow {
  const { dateOf, span } = visitCalendar()
  const forecasts = new Map(plan(tables).production.map((each) => [each.order.id, each]))
  return (order) => {
    const { day, ship, waits } = forecasts.get(order.id)!
    const op = currentOp(order)
    const sale = tables.sales.find((each) => each.id === order.order)
    const running = order.running?.op === op ? order.running : undefined
    const promised = sale?.lines.find((line) => line.made === order.id)?.promised ?? sale?.promised ?? null
    const steps = ops.map((each): Step => ({
      op: each, planned: dateOf(order.day[each]), day: dateOf(day[each]), made: order.made[each], hours: round(order.quantity * hoursPer(order.item, each)),
      state: isDone(order, each) ? 'done' : each !== op ? 'open' : running === undefined ? 'next' : running.paused === undefined ? 'running' : 'paused',
      waitsFor: waits.filter((wait) => wait.op === each).map((wait) => ({ item: wait.part, until: dateOf(wait.until) })),
    }))
    const stage = isFinished(order) ? 'finished' : running?.paused !== undefined ? 'paused' : running !== undefined ? 'running' : order.released ? 'released' : 'planned'
    return {
      id: order.id, product: order.item, name: itemOf(order.item).name, quantity: order.quantity, order: order.order ?? null,
      customerName: sale === undefined ? null : tables.customers.find((each) => each.id === sale.customer)?.name ?? null, promised: promised === null ? null : dateOf(promised),
      daysLate: promised === null ? 0 : span(promised, ship), released: order.released,
      state: waits.length > 0 && (stage === 'released' || stage === 'planned') ? 'waits' : stage, stage, parts: waits.length > 0 ? 'waits' : 'there',
      op: op ?? null, starts: dateOf(order.day.saw), ships: dateOf(ship), waitsFor: [...new Set(waits.map((wait) => wait.part))], hours: sum(steps, (step) => step.hours), steps,
    }
  }
}

export interface ShownPurchaseLine { item: string; name: string; quantity: number; price: number; sum: number; due: string; was: string | null; received: number; /** What was paid the time before, and in which order; null where that was the same, or nobody knows. */ last: { price: number; order: string } | null }
export interface PurchaseRow {
  id: string; supplier: string; supplierName: string; contents: string; /** What it brings by name, for the search. */ goods: string; items: string[]; status: PurchaseStatus; overdue: number; /** When it comes, by the hour where one is announced; at the gate, since when it stands there. */ due: string | null; total: number; by: string
  note: string | null; returned: string | null; dock: number | null; arrivedAt: string | null; announced: [string, string] | null; lines: ShownPurchaseLine[]; charges: { kind: Charge['kind']; text: string | null; amount: number }[]
  /** The last day its approval helps in time: an order waits for one of its parts. */
  approveBy: string | null
  /** Until when to decide and why: the hall waits, a price rises, a contract asks for it. */
  decideBy: string | null; decideWhy: 'hall' | 'price' | 'contract' | null
  /** When it was sent, or its approval asked for; since when the supplier owes an answer about the day. */
  sentAt: string | null; askedAt: string | null
  /** The day it was due before the supplier moved it, and how many working days that is. */
  was: string | null; moved: number
  /** The customer orders that are late because it comes later than confirmed. */
  delays: string[]
  /** What the supplier offered when he was asked: part of it sooner. */
  offer: { item: string; name: string; unit: string; quantity: number; day: string; freight: number } | null
}
export function showPurchase({ tables }: Context): (order: PurchaseOrder) => PurchaseRow {
  const { dateOf, moment } = visitCalendar()
  const last = (id: string, ...kinds: string[]): string | null => tables.history.filter((entry) => kinds.includes(entry.kind) && entry.records.includes(id)).at(-1)?.at ?? null
  /** A question to the supplier is over with the answer. */
  const unanswered = (id: string): string | null => {
    const asked = last(id, 'askedEarlier', 'askedWhen')
    return asked !== null && asked > (last(id, 'comes', 'stays', 'offers') ?? '') ? asked : null
  }
  /** The same item in the order before this one that went out. */
  const lastPaid = ({ id }: PurchaseOrder, { item, price }: PurchaseLine): ShownPurchaseLine['last'] => {
    const before = tables.purchases.filter((other) => other.id < id && other.status !== 'approval' && other.status !== 'returned' && other.lines.some((line) => line.item === item)).sort((left, right) => right.id.localeCompare(left.id))[0]
    const paid = before?.lines.find((line) => line.item === item)?.price ?? price
    return before === undefined || paid === price ? null : { price: paid, order: before.id }
  }
  return (order) => {
    const { express } = order
    // What is there already is not waited for.
    const open = order.lines.filter((line) => (line.received ?? 0) < line.quantity || order.status === 'received')
    // A service comes with nobody's truck: it has the day its contract asks for.
    const first = open.length > 0 ? Math.min(...open.map((line) => line.due)) : order.lines.length === 0 && order.status === 'ordered' ? order.decide?.day ?? null : null
    const needed = order.status !== 'approval' ? [] : order.lines.flatMap((line) => {
      const { firstShort } = coverage(tables, line.item)
      const lead = itemOf(line.item).lead ?? 0
      // What it cannot bring in time any more is no reason to hurry.
      return firstShort === null || firstShort < lead ? [] : [firstShort - lead]
    })
    const shifted = open.find((line) => line.due === first && line.was !== undefined && line.was < line.due)
    const by = needed.length === 0 ? null : Math.min(...needed)
    const date = (day: number | undefined): string | null => (day === undefined ? null : dateOf(day))
    return {
      id: order.id, supplier: order.supplier, supplierName: supplierOf(order.supplier).name, contents: order.lines.length > 0 ? contentsOf(order.lines) : order.charges.map((charge) => charge.text?.[language.value] ?? '').join(', '), goods: [...order.lines.map((line) => itemOf(line.item).name), ...order.charges.map((charge) => charge.text?.[language.value] ?? '')].join(', '), items: [...new Set(order.lines.map((line) => line.item))],
      status: order.status, overdue: order.status === 'ordered' && first !== null && first < 0 ? -first : 0, due: order.status === 'arrived' && order.arrivedAt !== undefined ? order.arrivedAt : first === null ? null : order.announced === undefined ? dateOf(first) : moment(first, order.announced[0]), total: totalOf(order), by: nameOf(order.by),
      note: order.note?.[language.value] ?? null, returned: order.returned ?? null, dock: order.dock ?? null, arrivedAt: order.arrivedAt ?? null, announced: order.announced ?? null, charges: order.charges.map(({ kind, text, amount }) => ({ kind, text: text?.[language.value] ?? null, amount })),
      lines: order.lines.map((line) => ({ item: line.item, name: itemOf(line.item).name, quantity: line.quantity, price: line.price, sum: round(billedOf(order, line) * line.price), due: dateOf(line.due), was: line.was === undefined ? null : dateOf(line.was), received: line.received ?? 0, last: lastPaid(order, line) })),
      approveBy: by === null ? null : dateOf(by), ...(order.status !== 'approval' ? { decideBy: null, decideWhy: null } : by !== null ? { decideBy: dateOf(by), decideWhy: 'hall' as const } : { decideBy: date(order.decide?.day), decideWhy: order.decide?.why ?? null }),
      sentAt: last(order.id, 'asked', 'ordered'), askedAt: unanswered(order.id), was: date(shifted?.was), moved: shifted === undefined ? 0 : shifted.due - shifted.was!,
      delays: delayedBy(tables, order),
      offer: express === undefined || order.status !== 'ordered' || last(order.id, 'offers') === null ? null : { ...express, name: itemOf(express.item).name, unit: itemOf(express.item).unit, day: dateOf(express.due) },
    }
  }
}

export interface SupplierRow extends Supplier {
  /** Percent of a year's deliveries that came on the confirmed day. */
  onTime: number
  /** What is on its way: orders, what they come to, how many of them are overdue. */
  open: number; openTotal: number; overdue: number
  /** What is bought there: price, days until it comes, how it is packed. */
  buys: { item: string; name: string; unit: Item['unit']; price: number; lead: number; pack: number; least: number }[]
}
export function showSupplier({ tables }: Context): (supplier: Supplier) => SupplierRow {
  return (known) => {
    const supplier = withToday(tables, known)
    const open = tables.purchases.filter((order) => order.supplier === supplier.id && (order.status === 'ordered' || order.status === 'arrived'))
    return {
      ...supplier, onTime: onTime(supplier), open: open.length, openTotal: sum(open, totalOf), overdue: open.filter((order) => order.status === 'ordered' && order.lines.some((line) => line.due < 0)).length,
      buys: [
        ...tables.items.filter((item) => item.supplier === supplier.id).map((item) => ({ price: item.cost, lead: item.lead ?? 0, pack: item.multiple ?? 1, least: item.moq ?? 1, item: item.id, name: itemOf(item.id).name, unit: item.unit })),
        // Dearer and faster: where to turn when the first one cannot.
        ...tables.items.flatMap((item) => (item.second?.supplier === supplier.id ? [{ price: item.second.price, lead: item.second.lead, pack: 1, least: item.second.quantity, item: item.id, name: itemOf(item.id).name, unit: item.unit }] : [])),
      ],
    }
  }
}

export interface ItemRow { id: string; name: string; unit: Item['unit']; inStock: number; hall: number; dockside: number; inspection: number; reserved: number; free: number; onOrder: number; lastsUntil: string | null; safety: number; value: number; made: boolean
  /** What a customer pays; null for what is not sold. */
  price: number | null
  /** The places it lies in. */
  places: string[]
  /** The next working days, today first: enough, less than the safety stock, or not enough. */
  outlook: ('enough' | 'low' | 'short')[]
  /** The day from which less than the safety stock is left; null when it never is. */
  lowFrom: string | null
}
export function showItem({ tables }: Context): (item: Item) => ItemRow {
  const { dateOf } = visitCalendar()
  const state: State = tables
  return (item) => {
    const cover = coverage(state, item.id)
    const own = state.bins.filter((bin) => bin.item === item.id)
    const free = own.filter((bin) => bin.state === 'free')
    const [hall, inStock] = [sum(free.filter((bin) => bin.warehouse === 'hall2'), (bin) => bin.quantity), sum(free, (bin) => bin.quantity)]
    // Free is what the days to come are counted from: what lies in the other building is a day away from the hall.
    const there = sum(own.filter((bin) => counts(item.id, bin)), (bin) => bin.quantity)
    const reserved = sum(cover.demands, (demand) => demand.quantity)
    const low = cover.balance.findIndex((left) => left < item.safety)
    return {
      id: item.id, name: itemOf(item.id).name, unit: item.unit, inStock, hall, dockside: round(inStock - hall), inspection: sum(own, (bin) => bin.quantity) - inStock, reserved, free: Math.max(0, round(there - reserved)),
      onOrder: sum(cover.supplies, (supply) => supply.quantity), lastsUntil: cover.firstShort === null ? null : dateOf(cover.firstShort - 1), safety: item.safety, value: sum(own, (bin) => bin.quantity * item.cost), made: item.supplier === undefined, price: item.price ?? null,
      places: own.map((bin) => bin.id).sort(), outlook: cover.balance.map((left) => (left < 0 ? 'short' : left < item.safety ? 'low' : 'enough')), lowFrom: low < 0 ? null : dateOf(low),
    }
  }
}

export interface BinRow extends Omit<Bin, 'since'> {
  name: string; unit: Item['unit']; since: string; aisle: string; bay: number; level: number; value: number
  /** Who gets it, the next one first: a production or a sales order. */
  claims: { order: string; quantity: number; day: string }[]
  /** What was measured, while it waits for its release. */
  measured: { value: number; lower: number; upper: number; at: string } | null
}
export function showBin({ tables }: Context): (bin: Bin) => BinRow {
  const { dateOf } = visitCalendar()
  return (bin) => {
    const place = places.find((each) => each.id === bin.id)!
    const item = itemOf(bin.item)
    const lot = bin.state === 'inspection' ? measuredIn(tables.inspections, bin) : undefined
    return {
      ...bin, since: dateOf(bin.since), name: item.name, unit: item.unit, aisle: place.aisle, bay: place.bay, level: place.level, value: round(bin.quantity * item.cost),
      claims: claimsOn(tables, bin).sort((left, right) => left.day - right.day).map((claim) => ({ ...claim, day: dateOf(claim.day) })), measured: lot === undefined ? null : { value: lot.measured, lower: lot.lower, upper: lot.upper, at: lot.measuredAt },
    }
  }
}

export interface HistoryRow extends Entry { byName: string }
export function showHistory(): (entry: Entry) => HistoryRow {
  const days = visitCalendar()
  return (entry) => ({ ...entry, data: spoken(entry.data, days), byName: nameOf(entry.by) })
}
