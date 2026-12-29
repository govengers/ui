// What to buy and when: parts whose stock falls below safety inside the horizon, in whole packs, and
// what a supplier charges for bringing them.
import { items, itemOf, suppliers } from '../data/catalogue'
import type { PurchaseOrder, State } from '../data/model'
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
/** What an order comes to: its lines and what is charged on top. */
export const totalOf = (order: Pick<PurchaseOrder, 'lines' | 'charges'>): number => round(sum(order.lines, (line) => line.quantity * line.price) + sum(order.charges, (charge) => charge.amount))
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
