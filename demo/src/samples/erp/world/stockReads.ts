// What the stock views read beside their lists: what lies here in figures, and the card of an item,
// everything that comes and goes with what is left after it.
import { itemOf } from '../data/catalogue'
import type { Tables } from '../data/model'
import { warehouseOf } from '../data/places'
import { proposalFor, supplierOf } from '../rules/buying'
import { coverage, days, round, sum } from '../rules/plan'
import { notFound } from '../../../fake/query'
import { visitCalendar } from './rows'

interface Context { tables: Tables }

export interface StockFigures { all: number; /** Of them in stock. */ items: number; bins: number; value: number; /** The places of the lots that wait for their release. */ waiting: string[]; /** What the truck brings to a place tomorrow. */ coming: Arrival[]; /** The last day the plan looks ahead to. */ until: string }
export interface Arrival { id: string; item: string; name: string; unit: string; quantity: number; from: string; to: string; done: boolean; day: string }
export function stock({ tables: { bins, items, transfers } }: Context): StockFigures {
  const { dateOf } = visitCalendar()
  return {
    coming: transfers.filter(({ done, to }) => !done && warehouseOf(to) !== undefined).map((each) => ({ ...each, name: itemOf(each.item).name, unit: itemOf(each.item).unit, day: dateOf(each.due) })),
    until: dateOf(days.at(-1)!), all: items.length, items: new Set(bins.map((bin) => bin.item)).size, bins: bins.length, value: round(sum(bins, (bin) => round(bin.quantity * itemOf(bin.item).cost))), waiting: bins.filter((bin) => bin.state === 'inspection').map((bin) => bin.id).sort() }
}

export interface Movement {
  id: string; day: string
  /** Below zero it goes. */
  quantity: number
  /** What is left after it. */
  left: number
  /** The supplier, the customer, or the bench it is for. */
  who: string
}
export interface StockCard {
  item: string; name: string; unit: string; safety: number; perBin: number
  supplier: string | null; lead: number | null
  /** Purchasing has it on its list of what to order. */
  proposed: boolean
  hall: number; days: string[]; balance: number[]; moves: Movement[]
}
export function stockCard({ tables }: Context, { item: id }: { item: string }): StockCard {
  const { dateOf } = visitCalendar()
  const item = tables.items.find((each) => each.id === id) ?? notFound()
  const { stock: hall, supplies, demands, balance } = coverage(tables, id)
  const customerOf = (order: string): string | undefined => tables.customers.find((each) => each.id === tables.sales.find((sale) => sale.id === order)?.customer)?.name
  const who = (order: string): string => {
    const made = tables.production.find((each) => each.id === order)
    if (made !== undefined) return `${made.quantity} ${itemOf(made.item).name}`
    // From the place it left; the number of a transfer has no page.
    const moved = tables.transfers.find((each) => each.id === order)
    if (moved !== undefined) return moved.from
    const bought = tables.purchases.find((each) => each.id === order)
    return bought === undefined ? customerOf(order) ?? '' : supplierOf(bought.supplier).name
  }
  // On one day the deliveries come first, as the plan counts them.
  const all = [...supplies.map((each) => ({ id: each.source, day: each.day, quantity: each.quantity })), ...demands.map((each) => ({ id: each.order, day: Math.max(0, each.need), quantity: -each.quantity }))]
    .filter((move) => move.day <= days.at(-1)!)
    .sort((left, right) => left.day - right.day || Number(left.quantity < 0) - Number(right.quantity < 0))
  let left = hall
  return {
    item: id, name: item.name, unit: item.unit, safety: item.safety, perBin: item.perBin, supplier: item.supplier === undefined ? null : supplierOf(item.supplier).name, lead: item.lead ?? null, proposed: proposalFor(tables, id) !== undefined, hall, days: days.map(dateOf), balance,
    moves: all.map((move) => ({ id: move.id, day: dateOf(move.day), quantity: move.quantity, left: left = round(left + move.quantity), who: who(move.id) })),
  }
}
