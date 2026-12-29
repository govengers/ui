// What to buy and when: parts whose stock falls below safety inside the horizon, in whole packs, and
// what a supplier charges for bringing them.
import { items, itemOf, suppliers } from '../data/catalogue'
import type { PurchaseLine, PurchaseOrder, State, Supplier } from '../data/model'
import { coverage, round, sum } from './plan'

export interface Proposal {
  item: string; supplier: string; quantity: number; amount: number
  /** The working day it has to be ordered on to be here in time. */
  orderBy: number
  /** `short` when something waits for it, `safety` when only the reserve is touched. */
  reason: 'short' | 'safety'
  /** How much is missing, or the reserve that is not kept. */
  missing: number
  /** The first day it is missing, and whether it is less on that day than in the end. */
  day: number; grows: boolean
  /** The supplier's free-delivery sum is reached by this line alone. */
  freeFreight: boolean
}

export const supplierOf = (id: string): (typeof suppliers)[number] => suppliers.find((supplier) => supplier.id === id) ?? suppliers[0]!
/** How many of a line are paid: what was ordered until all of it is here, then what came. What never came is not billed, what was kept on top is. */
export const billedOf = ({ status }: Pick<PurchaseOrder, 'status'>, { quantity, received }: PurchaseLine): number => (status === 'received' && received !== undefined ? received : Math.max(quantity, received ?? 0))
/** What an order comes to: its lines and what is charged on top. */
export const totalOf = (order: Pick<PurchaseOrder, 'lines' | 'charges' | 'status'>): number => round(sum(order.lines, (line) => billedOf(order, line) * line.price) + sum(order.charges, (charge) => charge.amount))
/** A supplier with what came from him since the morning: each truck that was booked in is a delivery, on time or not. */
export function withToday<Row extends Pick<Supplier, 'id' | 'deliveries' | 'lateDeliveries' | 'late'>>(state: State, supplier: Row): Row {
  const came = state.purchases.filter((order) => order.supplier === supplier.id).map(({ lines }) => lines.filter((line) => (line.received ?? 0) > 0)).filter((lines) => lines.length > 0)
    .map((lines) => Math.max(0, ...lines.map(({ due, was = due }) => -was)))
  return { ...supplier, deliveries: supplier.deliveries + came.length, lateDeliveries: supplier.lateDeliveries + came.filter((days) => days > 0).length, late: [...supplier.late, ...came].slice(-supplier.late.length) }
}
export const freightFor = (supplier: string, goods: number): number => (goods >= supplierOf(supplier).freeFreight ? 0 : supplierOf(supplier).freight)
/** The next whole pack, and at least the smallest order. */
export const inPacks = (item: string, quantity: number): number => {
  const { moq = 1, multiple = 1 } = itemOf(item)
  return Math.max(moq, Math.ceil(quantity / multiple) * multiple)
}

export function proposalFor(state: State, item: string): Proposal | undefined {
  const { supplier, safety, lead = 0, cost } = itemOf(item)
  if (supplier === undefined) return undefined
  const cover = coverage(state, item)
  // An order that waits for approval is on its way as far as buying goes.
  const waiting = sum(state.purchases.filter((order) => order.status === 'approval').flatMap((order) => order.lines).filter((line) => line.item === item), (line) => line.quantity)
  const end = round(cover.balance.at(-1)! + waiting)
  if (end >= safety) return undefined
  const quantity = inPacks(item, safety - end)
  const below = cover.balance.findIndex((value) => value < safety)
  const zero = cover.balance.findIndex((value) => value < 0)
  const day = zero >= 0 && cover.supplies.every((supply) => supply.day < zero) ? zero : below
  const amount = round(quantity * cost)
  return { item, supplier, quantity, amount, day, orderBy: Math.max(0, day - lead), reason: end < 0 ? 'short' : 'safety', missing: end < 0 ? -end : safety, grows: end < 0 && -cover.balance[day]! < -end, freeFreight: amount >= supplierOf(supplier).freeFreight }
}

export const proposals = (state: State): Proposal[] => items.flatMap((item) => proposalFor(state, item.id) ?? [])
