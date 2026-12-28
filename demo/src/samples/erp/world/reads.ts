// What the views read beside the lists: figures over the whole state, the morning's shortages, and
// answers to "what if" (ticked fixes, a new order). A what-if is a read: it changes nothing.
import { centres, itemOf } from '../data/catalogue'
import type { State, Tables } from '../data/model'
import { freightFor, proposals, supplierOf, totalOf, type Proposal } from '../rules/buying'
import { cheapest, fixesFor, lateFor, withFixes, type FixKind } from '../rules/fixes'
import { lateOrders, plan, days, round, sum, type OrderForecast } from '../rules/plan'
import { offersFor } from '../rules/promise'
import { causeOf, shortageOf, shortages, whereabouts, type Cause, type Shortage } from '../rules/shortages'
import { placeFor } from '../rules/stock'
import { notFound } from '../../../fake/query'
import { spoken, visitCalendar } from './rows'

interface Context { tables: Tables }
type Dated<Row, Keys extends keyof Row> = Omit<Row, Keys> & { [Key in Keys]: string }

export interface Overview {
  /** When the plan ran last night, and when it runs next. */
  plannedAt: string; nextPlan: string
  late: { orders: number; total: number }
  open: { orders: number; total: number }
  /** Parts that hold up a customer order or the hall; deliveries at the gate; orders that wait for a signature. */
  holdUps: number; soon: number; atGate: number; toApprove: number
}
export function overview({ tables }: Context): Overview {
  const { moment } = visitCalendar()
  const result = plan(tables)
  const missing = shortages(tables, result)
  const late = lateOrders(result)
  const open = result.sales.filter(({ order }) => order.status === 'confirmed')
  const holdUps = missing.filter((each) => each.group !== 'soon').length
  return {
    plannedAt: moment(0, '05:30'), nextPlan: moment(1, '05:30'), late: { orders: late.orders.length, total: late.total }, open: { orders: open.length, total: sum(open, (each) => each.total) },
    holdUps, soon: missing.length - holdUps, atGate: tables.purchases.filter((order) => order.status === 'arrived').length, toApprove: tables.purchases.filter((order) => order.status === 'approval').length,
  }
}

export interface ShortageRow extends Omit<Shortage, 'day' | 'act'> { name: string; unit: string; day: string; act: { what: 'order' | 'approve'; by: string } | null }
export function shortageRows({ tables }: Context): ShortageRow[] {
  const { dateOf } = visitCalendar()
  return shortages(tables, plan(tables)).map((each) => ({ ...each, name: itemOf(each.item).name, unit: itemOf(each.item).unit, day: dateOf(each.day), act: each.act === undefined ? null : { what: each.act.what, by: dateOf(each.act.by) } }))
}

export interface ShownFix { key: FixKind; data: Record<string, string | number>; day: string; cost: number; /** Customer orders that are on time again with this fix alone. */ alone: number; /** What it asks too much of: the price of moving work. */ overload: Overload[] }
export interface Overload { op: string; day: string; hours: number; capacity: number }
export interface HeldUp { id: string; customer: string; total: number; promised: string; ships: string; late: number; /** With the ticked fixes. */ then: { ships: string; late: number } }
export interface ShortageDetail {
  item: string; name: string; unit: string; safety: number; shortage: ShortageRow | null
  /** Why it is missing: the kind picks the sentence (`erp.cause.<kind>`), the data fills it. */
  cause: { kind: Cause['kind']; data: Record<string, string | number> } | null
  whereabouts: ReturnType<typeof whereabouts>
  /** Its place in the hall with room for what stands at the gate; what the order that waits for approval comes to. */
  home: string | null; asked: number | null
  days: string[]; balance: number[]
  /** What comes and goes on each day, by order: the reason for a bar. */
  moves: { source: string; quantity: number }[][]
  fixes: ShownFix[]; cheapest: FixKind[]
  /** With the ticked fixes; null while none is. */
  draft: { balance: number[]; cost: number; short: number; late: number; lateTotal: number; overload: Overload[] } | null
  orders: HeldUp[]
}
export function shortageDetail({ tables }: Context, { item, fixes = '' }: { item: string; fixes?: string }): ShortageDetail {
  const { dateOf } = visitCalendar()
  const now = plan(tables)
  const cover = now.coverage.find((each) => each.item === item) ?? notFound()
  const { name, unit, safety } = itemOf(item)
  const offered = fixesFor(tables, item)
  const picks = offered.filter((fix) => fixes.split(',').includes(fix.key))
  const after = picks.length === 0 ? undefined : plan(withFixes(tables, picks).state)
  const held = lateFor(now, item).sort((left, right) => (left.order.promised ?? 0) - (right.order.promised ?? 0))
  const then = (each: OrderForecast): { ships: string; late: number } => {
    const forecast = after?.sales.find(({ order }) => order.id === each.order.id) ?? each
    return { ships: dateOf(forecast.ship!), late: forecast.late }
  }
  const orders = held.map((each): HeldUp => ({ id: each.order.id, customer: tables.customers.find(({ id }) => id === each.order.customer)?.name ?? '', total: each.total, promised: dateOf(each.order.promised ?? 0), ships: dateOf(each.ship!), late: each.late, then: then(each) }))
  const shortage = shortageOf(tables, now, item)
  const cause = shortage === undefined ? undefined : causeOf(tables, cover)
  const gate = cause?.kind === 'arrived' ? cause.quantity : 0
  const asked = cause?.kind === 'approval' ? tables.purchases.find((order) => order.id === cause.order) : undefined
  const full = (load: typeof now.load): typeof now.load => load.filter((cell) => cell.hours > cell.capacity)
  const known = new Set(full(now.load).map((cell) => `${cell.op} ${cell.day} ${cell.hours}`))
  const overload = (then: typeof now): Overload[] => full(then.load).filter((cell) => !known.has(`${cell.op} ${cell.day} ${cell.hours}`)).map((cell) => ({ op: cell.op, day: dateOf(cell.day), hours: cell.hours, capacity: cell.capacity }))
  return {
    item, name, unit, safety, whereabouts: whereabouts(tables, cover), home: placeFor(tables.bins, item, gate) ?? null, asked: asked === undefined ? null : totalOf(asked), days: days.map(dateOf), balance: cover.balance, orders,
    cause: cause === undefined ? null : { kind: cause.kind, data: spoken({ ...cause, item }, visitCalendar()) },
    shortage: shortage === undefined ? null : shortageRows({ tables }).find((each) => each.item === item) ?? null,
    moves: days.map((day) => [...cover.supplies.filter((supply) => supply.day === day).map(({ source, quantity }) => ({ source, quantity })), ...cover.demands.filter((demand) => demand.need === day).map(({ order, quantity }) => ({ source: order, quantity: -quantity }))]),
    fixes: offered.map((fix) => {
      const then = plan(withFixes(tables, [fix]).state)
      return { key: fix.key, data: spoken({ ...fix.data, item }, visitCalendar()), day: dateOf(fix.day), cost: fix.cost, alone: held.length - lateFor(then, item).length, overload: overload(then) }
    }),
    cheapest: offered.length > 0 ? cheapest(tables, item, offered) : [],
    draft: after === undefined ? null : {
      balance: after.coverage.find((each) => each.item === item)!.balance, cost: sum(picks, (fix) => fix.cost), short: after.coverage.find((each) => each.item === item)!.short,
      late: orders.filter((each) => each.then.late > 0).length, lateTotal: sum(orders.filter((each) => each.then.late > 0), (each) => each.total),
      overload: overload(after),
    },
  }
}

export interface ToOrder { supplier: string; name: string; goods: number; freight: number; freeFrom: number; lines: (Dated<Proposal, 'orderBy' | 'day'> & { name: string; unit: string; price: number; multiple: number; least: number })[] }
/** What to buy today, one entry per supplier: the largest order first. */
export function toOrder({ tables }: Context): ToOrder[] {
  const { dateOf } = visitCalendar()
  const all = proposals(tables)
  return [...new Set(all.map((each) => each.supplier))].map((supplier) => {
    const lines = all.filter((each) => each.supplier === supplier)
    const goods = sum(lines, (line) => line.amount)
    return {
      supplier, name: supplierOf(supplier).name, goods, freight: freightFor(supplier, goods), freeFrom: supplierOf(supplier).freeFreight,
      lines: lines.map((line) => ({ ...line, orderBy: dateOf(line.orderBy), day: dateOf(line.day), name: itemOf(line.item).name, unit: itemOf(line.item).unit, price: itemOf(line.item).cost, multiple: itemOf(line.item).multiple ?? 1, least: itemOf(line.item).moq ?? 1 })),
    }
  }).sort((left, right) => right.goods - left.goods)
}

export interface ShownOffers { ship: string; waitsFor: { part: string; name: string; day: string }[]; offers: { choice: 'all' | 'split' | 'wish'; deliveries: { day: string; pieces: number }[] }[] }
/** The dates a new order could have. `lines` is `WB-2000:6,PS-6:6`, `wanted` a date. */
export function offers({ tables }: Context, { lines = '', wanted = '' }: { lines?: string; wanted?: string }): ShownOffers | null {
  const { dateOf, dayOf } = visitCalendar()
  const wished = lines.split(',').filter(Boolean).map((line) => {
    const [item = '', quantity = '0'] = line.split(':')
    return { item, quantity: Number(quantity), price: itemOf(item).price ?? 0 }
  }).filter((line) => line.quantity > 0)
  if (wished.length === 0) return null
  const answer = offersFor(tables, wished, wanted === '' ? null : dayOf(wanted))
  return {
    ship: dateOf(answer.ship), waitsFor: answer.waitsFor.map(({ part, day }) => ({ part, name: itemOf(part).name, day: dateOf(day) })),
    offers: answer.offers.map(({ choice, deliveries }) => ({ choice, deliveries: deliveries.map(({ day, pieces }) => ({ day: dateOf(day), pieces })) })),
  }
}

export interface PlanCell { day: string; hours: number; orders: string[] }
export interface PlanRow { op: string; name: string; capacity: number; cells: PlanCell[] }
/** Work centres by days with the hours of each cell; the orders themselves are `live.production`. */
export function board({ tables }: Context): { days: string[]; centres: PlanRow[]; overloads: { op: string; day: string; over: number }[] } {
  const { dateOf } = visitCalendar()
  const { load } = plan(tables as State)
  return {
    days: days.map(dateOf),
    centres: centres.map(({ op, name, hours }) => ({ op, name, capacity: hours, cells: load.filter((cell) => cell.op === op).map((cell) => ({ day: dateOf(cell.day), hours: cell.hours, orders: cell.orders })) })),
    overloads: load.filter((cell) => cell.hours > cell.capacity).map((cell) => ({ op: cell.op, day: dateOf(cell.day), over: round(cell.hours - cell.capacity) })),
  }
}
