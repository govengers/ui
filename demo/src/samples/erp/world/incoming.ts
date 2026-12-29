// What the views of purchasing and receiving read beside the lists: where every delivery stands today,
// what hangs on it, and what a purchase order would do to the stock.
import { itemOf } from '../data/catalogue'
import type { Entry, Op, PurchaseOrder, Tables } from '../data/model'
import { proposals, supplierOf, totalOf, withToday } from '../rules/buying'
import { hangsOn, itemsOf, nextPart, openOf, reachOf } from '../rules/incoming'
import { days, plan, sum } from '../rules/plan'
import { notFound } from '../../../fake/query'
import { showPurchase, visitCalendar, type PurchaseRow } from './rows'

interface Context { tables: Tables }

/** Someone who needs what is in it: a production order for one of its operations, or a customer order that ships from stock. */
export interface ShownHang {
  order: string; op: Op; day: string
  /** The day it can go on, when that is later than planned. */
  until: string | null
  /** `here`: how many of them come with it; null once something of it is in the racks, where nobody can tell. */
  parts: { item: string; name: string; quantity: number; here: number | null; unit: string }[]
  /** What is made: "10 Mobile test table 900 x 600"; null for a customer order from stock. */
  makes: { quantity: number; name: string } | null
  sale: { id: string; customer: string; ships: string; daysLate: number } | null
}
function hangsOf({ tables }: Context, order: PurchaseOrder): ShownHang[] {
  const { dateOf, span } = visitCalendar()
  const forecasts = plan(tables).sales
  return hangsOn(tables, order).map(({ order: id, op, need, until, parts }) => {
    const made = tables.production.find((each) => each.id === id)
    const sale = forecasts.find((each) => each.order.id === (made === undefined ? id : made.order))
    return {
      order: id, op, day: dateOf(need), until: until === null ? null : dateOf(until), parts: parts.map(({ item, quantity, here }) => ({ item, quantity, here: order.lines.some((line) => (line.received ?? 0) > 0) ? null : here, name: itemOf(item).name, unit: itemOf(item).unit })),
      makes: made === undefined ? null : { quantity: made.quantity, name: itemOf(made.item).name },
      sale: sale === undefined || sale.ship === null ? null : { id: sale.order.id, customer: tables.customers.find((each) => each.id === sale.order.customer)?.name ?? '', ships: dateOf(sale.ship), daysLate: span(sale.wish, sale.wish + sale.late) },
    }
  })
}

/** gate: the truck is here. done: booked in today. */
export type Stage = 'gate' | 'today' | 'overdue' | 'later' | 'done'
/** One item of a delivery on the way into the racks; `open` is what is still to come. */
export interface DeliveryLine { item: string; name: string; unit: string; ordered: number; open: number; received: number; /** Of an order that comes in parts: what comes on another day. */ later: { quantity: number; day: string } | null }
/** All there is to know of a delivery at the dock, so that a lost connection stops nobody who counts. */
export interface Delivery {
  id: string; supplier: string; supplierName: string; contact: string; city: string; stage: Stage
  dock: number | null; arrivedAt: string | null; announced: [string, string] | null; due: string | null; overdue: number
  lines: DeliveryLine[]
  /** The production orders that wait for it now, and whether a customer gets something late because of it. */
  waits: string[]; late: boolean
  /** Everybody who needs it, the first one first. */
  hangs: ShownHang[]
  /** What was booked in today, and where it lies. */
  booked: { item: string; name: string; unit: string; quantity: number; bin: string; damaged: boolean; at: string }[]
}
/** What somebody booked in of it today. */
const bookedToday = (tables: Tables, id: string, midnight: string): Entry[] => tables.history.filter((entry) => (entry.kind === 'booked' || entry.kind === 'damaged') && entry.records.includes(id) && entry.at >= midnight)

function stageOf(order: PurchaseOrder, booked: readonly Entry[]): Stage | undefined {
  if (order.status === 'arrived') return 'gate'
  if (order.status === 'received') return booked.length > 0 ? 'done' : undefined
  // A service brings nothing to the gate.
  if (order.status !== 'ordered' || order.lines.length === 0) return undefined
  const day = Math.min(...order.lines.filter((line) => (line.received ?? 0) < line.quantity).map((line) => line.due))
  return day < 0 ? 'overdue' : day === 0 ? 'today' : 'later'
}
const stages: readonly Stage[] = ['gate', 'today', 'overdue', 'later', 'done']
/** Every delivery that is here, is announced, or was booked in today; whoever has stood longest first. */
export function deliveries({ tables }: Context): Delivery[] {
  const { moment, dateOf } = visitCalendar()
  const forecast = plan(tables)
  const show = showPurchase({ tables })
  return tables.purchases.flatMap((order): Delivery[] => {
    const booked = bookedToday(tables, order.id, moment(0, '00:00'))
    const stage = stageOf(order, booked)
    if (stage === undefined) return []
    const { supplierName, dock, arrivedAt, announced, due, overdue } = show(order)
    const { contact, city } = supplierOf(order.supplier)
    // One line for each item: a person counts what is on the pallet, not the lines of the order.
    const here = nextPart(order)
    const lines = itemsOf(order).map((item): DeliveryLine => {
      const own = order.lines.filter((line) => line.item === item)
      const after = own.filter((line) => openOf(line) > 0 && !here.includes(line))
      return {
        item, name: itemOf(item).name, unit: itemOf(item).unit, ordered: sum(own, (line) => line.quantity), received: sum(own, (line) => line.received ?? 0), open: sum(own.filter((line) => here.includes(line)), openOf),
        later: after.length === 0 ? null : { quantity: sum(after, openOf), day: dateOf(Math.min(...after.map((line) => line.due))) },
      }
    })
    const missing = stage === 'done' ? [] : lines.filter((line) => line.open > 0).map((line) => line.item)
    const waiting = forecast.production.filter(({ waits }) => waits.some((wait) => missing.includes(wait.part)))
    return [{
      id: order.id, supplier: order.supplier, supplierName, contact, city, stage, dock, arrivedAt, announced, due, overdue, lines, hangs: hangsOf({ tables }, order),
      waits: waiting.map((made) => made.order.id), late: waiting.some((made) => forecast.sales.some((sale) => sale.order.id === made.order.order && sale.because.some((item) => missing.includes(item)))),
      booked: booked.map(({ kind, at, data }) => {
        const { name, unit } = itemOf(String(data['item']))
        return { item: String(data['item']), name, unit, quantity: Number(data['quantity']), bin: String(data['bin']), damaged: kind === 'damaged', at }
      }),
    }]
  }).sort((left, right) => stages.indexOf(left.stage) - stages.indexOf(right.stage) || (left.arrivedAt ?? '').localeCompare(right.arrivedAt ?? '') || (left.due ?? '').localeCompare(right.due ?? '') || left.id.localeCompare(right.id))
}

export interface Purchase {
  order: PurchaseRow; contact: string; city: string; hangs: ShownHang[]
  /** What it does to the stock of each of its items, day by day. */
  reach: { item: string; name: string; unit: string; safety: number; before: number[]; after: number[]; lasts: number | null; enough: number }[]
  days: string[]
}
export function purchase({ tables }: Context, { id }: { id: string }): Purchase {
  const { dateOf } = visitCalendar()
  const found = tables.purchases.find((each) => each.id === id) ?? notFound()
  const { contact, city } = supplierOf(found.supplier)
  return {
    order: showPurchase({ tables })(found), contact, city, hangs: hangsOf({ tables }, found), days: days.map(dateOf),
    reach: itemsOf(found).map((item) => ({ ...reachOf(tables, found, item), name: itemOf(item).name, unit: itemOf(item).unit, safety: itemOf(item).safety })),
  }
}

/** Everything that waits for a yes, what has to be decided first on top: whoever goes through them waits for nothing. */
export function approvals(context: Context): Purchase[] {
  return context.tables.purchases.filter((order) => order.status === 'approval').map(({ id }) => purchase(context, { id })).sort((left, right) => (left.order.decideBy ?? '9').localeCompare(right.order.decideBy ?? '9') || left.order.id.localeCompare(right.order.id))
}

export interface Buying {
  /** `today`: how many cannot wait until tomorrow. */
  toOrder: { items: number; today: number; first: string | null }
  toApprove: { orders: number; total: number; first: string | null }
  open: { orders: number; total: number; overdue: number }
  suppliers: { all: number; worst: { name: string; onTime: number } }
}
/** How much stands behind each tab. */
export function buying({ tables }: Context): Buying {
  const { dateOf } = visitCalendar()
  const wanted = proposals(tables)
  const [asked, sent] = [tables.purchases.filter((each) => each.status === 'approval'), tables.purchases.filter((each) => each.status === 'ordered' || each.status === 'arrived')]
  const show = showPurchase({ tables })
  // The day a price goes up is a day too late.
  const until = asked.flatMap((each) => { const { decideBy, decideWhy } = show(each); return decideWhy === 'price' ? dateOf(each.decide!.day - 1) : decideBy ?? [] }).sort()
  const worst = tables.suppliers.map((each) => withToday(tables, each)).map((each) => ({ name: each.name, onTime: Math.round((1 - each.lateDeliveries / each.deliveries) * 100) })).sort((left, right) => left.onTime - right.onTime)[0]!
  return {
    toOrder: { items: wanted.length, today: wanted.filter((each) => each.orderBy === 0).length, first: wanted.length === 0 ? null : dateOf(Math.min(...wanted.map((each) => each.orderBy))) },
    toApprove: { orders: asked.length, total: sum(asked, totalOf), first: until[0] ?? null },
    open: { orders: sent.length, total: sum(sent, totalOf), overdue: sent.filter((each) => show(each).overdue > 0).length },
    suppliers: { all: tables.suppliers.length, worst },
  }
}
