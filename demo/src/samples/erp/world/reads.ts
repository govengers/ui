// What the views read beside the lists: figures over the whole state, the morning's shortages, and
// answers to "what if" (ticked fixes, a new order). A what-if is a read: it changes nothing.
import { itemOf } from '../data/catalogue'
import type { Tables } from '../data/model'
import { freightFor, proposals, supplierOf, type Proposal } from '../rules/buying'
import { cheapest, fixesFor, lateFor, withFixes, type FixKind } from '../rules/fixes'
import { lateOrders, plan, days, sum, type OrderForecast } from '../rules/plan'
import { offersFor } from '../rules/promise'
import { causeOf, shortageOf, shortages, whereabouts, type Cause, type Shortage } from '../rules/shortages'
import { notFound } from '../../../fake/query'
import { linesFrom } from './orderReads'
import { oneOf, spoken, trucksOf, visitCalendar, type Truck } from './rows'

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
export interface HeldUp { id: string; customer: string; total: number; promised: string; ships: string; late: number; trucks: Truck[]; /** With the ticked fixes. */ then: { ships: string; late: number } }
export interface ShortageDetail {
  item: string; name: string; unit: string; safety: number; shortage: ShortageRow | null
  /** Why it is missing: the kind picks the sentence (`erp.cause.<kind>`), the data fills it. */
  cause: { kind: Cause['kind']; data: Record<string, string | number> } | null
  whereabouts: ReturnType<typeof whereabouts>
  days: string[]; balance: number[]
  /** What comes and goes on each day, by order: the reason for a bar. */
  moves: { source: string; quantity: number }[][]
  fixes: ShownFix[]; cheapest: FixKind[]
  /** With the ticked fixes; null while none is. */
  draft: { fixes: FixKind[]; balance: number[]; cost: number; short: number; late: number; lateTotal: number; overload: Overload[] } | null
  orders: HeldUp[]
  /** Days on which the work it goes into is more than there are hours, as the plan stands: the price of a fix that moved work, for as long as nobody has settled it. */
  strain: Overload[]
}
export function shortageDetail({ tables }: Context, { item, fixes = '' }: { item: string; fixes?: string }): ShortageDetail {
  const { dateOf, span } = visitCalendar()
  const now = plan(tables)
  const cover = now.coverage.find((each) => each.item === item) ?? notFound()
  const { name, unit, safety } = itemOf(item)
  const offered = fixesFor(tables, item)
  const picks = offered.filter((fix) => fixes.split(',').includes(fix.key))
  const after = picks.length === 0 ? undefined : plan(withFixes(tables, picks).state)
  const held = lateFor(now, item).sort((left, right) => (left.order.promised ?? 0) - (right.order.promised ?? 0))
  const then = (each: OrderForecast): { ships: string; late: number } => {
    // The same delivery as before the fix: of an order with two trucks the other one has its own days.
    const { promised, ships } = oneOf(each)
    const forecast = after?.sales.find(({ order }) => order.id === each.order.id) ?? each
    const ship = forecast.trucks.find(({ wish }) => wish === promised)?.ship ?? ships!
    return { ships: dateOf(ship), late: Math.max(0, span(promised ?? 0, ship)) }
  }
  const orders = held.map((each): HeldUp => ({ id: each.order.id, customer: tables.customers.find(({ id }) => id === each.order.customer)?.name ?? '', total: each.total, promised: dateOf(oneOf(each).promised ?? 0), ships: dateOf(oneOf(each).ships!), late: span(each.wish, each.wish + each.late), trucks: trucksOf(each, visitCalendar()), then: then(each) }))
  const shortage = shortageOf(tables, now, item)
  const cause = shortage === undefined ? undefined : causeOf(tables, cover)
  const full = (load: typeof now.load): typeof now.load => load.filter((cell) => cell.hours > cell.capacity)
  const known = new Set(full(now.load).map((cell) => `${cell.op} ${cell.day} ${cell.hours}`))
  const shown = (cells: typeof now.load): Overload[] => cells.map((cell) => ({ op: cell.op, day: dateOf(cell.day), hours: cell.hours, capacity: cell.capacity }))
  const overload = (then: typeof now): Overload[] => shown(full(then.load).filter((cell) => !known.has(`${cell.op} ${cell.day} ${cell.hours}`)))
  const users = new Set(cover.demands.map(({ order }) => order))
  return {
    item, name, unit, safety, whereabouts: whereabouts(tables, cover), days: days.map(dateOf), balance: cover.balance, orders,
    strain: shown(full(now.load).filter((cell) => cell.orders.some((order) => users.has(order)))),
    cause: cause === undefined ? null : { kind: cause.kind, data: spoken({ ...cause, item }, visitCalendar()) },
    shortage: shortage === undefined ? null : shortageRows({ tables }).find((each) => each.item === item) ?? null,
    moves: days.map((day) => [...cover.supplies.filter((supply) => supply.day === day).map(({ source, quantity }) => ({ source, quantity })), ...cover.demands.filter((demand) => demand.need === day).map(({ order, quantity }) => ({ source: order, quantity: -quantity }))]),
    fixes: offered.map((fix) => {
      const then = plan(withFixes(tables, [fix]).state)
      return { key: fix.key, data: spoken({ ...fix.data, item }, visitCalendar()), day: dateOf(fix.day), cost: fix.cost, alone: held.length - lateFor(then, item).length, overload: overload(then) }
    }),
    cheapest: offered.length > 0 ? cheapest(tables, item, offered) : [],
    draft: after === undefined ? null : {
      fixes: picks.map((fix) => fix.key),
      balance: after.coverage.find((each) => each.item === item)!.balance, cost: sum(picks, (fix) => fix.cost), short: after.coverage.find((each) => each.item === item)!.short,
      late: orders.filter((each) => each.then.late > 0).length, lateTotal: sum(orders.filter((each) => each.then.late > 0), (each) => each.total),
      overload: overload(after),
    },
  }
}

/** `fee` is what bringing it costs below `freeFrom`, `freight` what it costs as proposed. */
export interface ToOrder { supplier: string; name: string; goods: number; freight: number; fee: number; freeFrom: number; lines: (Dated<Proposal, 'orderBy' | 'day'> & { /** It cannot wait until tomorrow. */ today: boolean; /** The day it is here if it goes out now, where that is too late. */ late: string | null; name: string; unit: string; price: number; multiple: number; least: number })[] }
/** What to buy today, one entry per supplier: the largest order first. */
export function toOrder({ tables }: Context): ToOrder[] {
  const { dateOf } = visitCalendar()
  const all = proposals(tables)
  return [...new Set(all.map((each) => each.supplier))].map((supplier) => {
    const lines = all.filter((each) => each.supplier === supplier)
    const goods = sum(lines, (line) => line.amount)
    return {
      supplier, name: supplierOf(supplier).name, goods, freight: freightFor(supplier, goods), fee: supplierOf(supplier).freight, freeFrom: supplierOf(supplier).freeFreight,
      lines: lines.map((line) => ({ ...line, today: line.orderBy === 0, late: (itemOf(line.item).lead ?? 0) > line.day ? dateOf(itemOf(line.item).lead ?? 0) : null, orderBy: dateOf(line.orderBy), day: dateOf(line.day), name: itemOf(line.item).name, unit: itemOf(line.item).unit, price: itemOf(line.item).cost, multiple: itemOf(line.item).multiple ?? 1, least: itemOf(line.item).moq ?? 1 })),
    }
  }).sort((left, right) => left.lines.map((line) => line.orderBy).sort()[0]!.localeCompare(right.lines.map((line) => line.orderBy).sort()[0]!) || right.goods - left.goods)
}

export interface ShownOffers {
  ship: string
  /** Days after the wish, and the working days it takes once the last part is there. */
  after: number; build: number
  /** What is not free today, the last to come first. */
  waitsFor: { part: string; name: string; day: string; /** On no order yet: its day holds if it is ordered today. */ open: boolean }[]
  offers: { choice: 'all' | 'split' | 'wish'; deliveries: { day: string; /** What is on that truck. */ goods: { name: string; quantity: number }[] }[] }[]
}
/** The dates a new order could have. `lines` is `WB-2000:6,PS-6:6`, `wanted` a date. */
export function offers({ tables }: Context, { lines = '', wanted = '' }: { lines?: string; wanted?: string }): ShownOffers | null {
  const { dateOf, dayOf, span } = visitCalendar()
  const wished = linesFrom(lines)
  if (wished.length === 0) return null
  const wish = wanted === '' ? null : dayOf(wanted)
  const answer = offersFor(tables, wished, wish)
  const waitsFor = answer.waitsFor.filter((each) => each.day > 0)
  return {
    ship: dateOf(answer.ship), after: wish === null ? 0 : span(wish, answer.ship), build: answer.ship - (waitsFor[0]?.day ?? 0), waitsFor: waitsFor.map(({ part, day, open }) => ({ part, name: itemOf(part).name, day: dateOf(day), open })),
    offers: answer.offers.map(({ choice, deliveries }) => ({ choice, deliveries: deliveries.map(({ day, lines: goods }) => ({ day: dateOf(day), goods: goods.map(({ item, quantity }) => ({ name: itemOf(item).name, quantity })) })) })),
  }
}
