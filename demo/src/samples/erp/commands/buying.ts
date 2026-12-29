// Purchase orders: placed, approved, sent back, asked about.
import { approvalLimit, itemOf } from '../data/catalogue'
import type { PurchaseLine, PurchaseOrder, State } from '../data/model'
import { freightFor, inPacks, totalOf } from '../rules/buying'
import { Draft, nextId } from '../rules/changes'
import { sum } from '../rules/plan'
import { Refused } from '../rules/refused'

const orderOf = (state: State, id: string): PurchaseOrder => {
  const order = state.purchases.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  return order
}

/** One order to one supplier; above the limit it waits for approval instead of going out. */
export function placePurchase(state: State, { supplier, lines, by }: { supplier: string; lines: readonly { item: string; quantity: number }[]; by: string }): Draft {
  if (lines.length === 0) throw new Refused('noLines')
  for (const { item, quantity } of lines) {
    const { multiple = 1, moq = 1, unit } = itemOf(item)
    if (itemOf(item).supplier !== supplier) throw new Refused('otherSupplier', { item })
    if (inPacks(item, quantity) !== quantity) throw new Refused('pack', { item, quantity: multiple, least: moq, unit })
  }
  const goods = sum(lines, (line) => line.quantity * itemOf(line.item).cost)
  const freight = freightFor(supplier, goods)
  const order = { status: 'ordered' as PurchaseOrder['status'], supplier, by, charges: freight === 0 ? [] : [{ kind: 'freight' as const, amount: freight }], lines: lines.map(({ item, quantity }) => ({ item, quantity, price: itemOf(item).cost, due: itemOf(item).lead ?? 0 })) }
  const id = nextId('PO', state.purchases)
  const amount = totalOf(order)
  if (amount > approvalLimit) order.status = 'approval'
  return new Draft(state).add({ table: 'purchases', insert: { id, ...order } }).note(order.status === 'approval' ? 'asked' : 'ordered', [id, ...lines.map((line) => line.item)], { order: id, supplier, amount })
}

export function approvePurchase(state: State, { id }: { id: string }): Draft {
  const order = orderOf(state, id)
  if (order.status !== 'approval') throw new Refused('decided', { order: id })
  return new Draft(state).add({ table: 'purchases', id, set: { status: 'ordered' } }).note('approved', [id, ...order.lines.map((line) => line.item)], { supplier: order.supplier, amount: totalOf(order) })
}

/** Back to whoever asked, with a sentence that says why. */
export function returnPurchase(state: State, { id, reason }: { id: string; reason: string }): Draft {
  const order = orderOf(state, id)
  if (order.status !== 'approval') throw new Refused('decided', { order: id })
  if (reason.trim() === '') throw new Refused('reasonMissing')
  return new Draft(state).add({ table: 'purchases', id, set: { status: 'returned', returned: reason.trim() } }).note('returned', [id], { reason: reason.trim() })
}

/** A service comes with nobody's truck: that it was done is what one books. */
export function finishService(state: State, { id }: { id: string }, at: string): Draft {
  const order = orderOf(state, id)
  if (order.status !== 'ordered' || order.lines.length > 0) throw new Refused('noService', { order: id })
  return new Draft(state).add({ table: 'purchases', id, set: { status: 'received', arrivedAt: at } }).note('serviced', [id], { supplier: order.supplier })
}

/** Only a question: the plan stays as it is until the supplier answers. Of what is overdue one asks when it comes at all. */
export function askEarlierDate(state: State, { id }: { id: string }): Draft {
  const order = orderOf(state, id)
  // A service comes with nobody's truck.
  if (order.status !== 'ordered' || order.lines.length === 0) throw new Refused('notOnTheWay', { order: id })
  const isOverdue = order.lines.some((line) => line.due < 0 && (line.received ?? 0) < line.quantity)
  return new Draft(state).note(isOverdue ? 'askedWhen' : 'askedEarlier', [id], { supplier: order.supplier })
}

const awaited = (line: PurchaseLine): boolean => (line.received ?? 0) < line.quantity
/** What the supplier says to that: what is overdue comes the next working day, a part may come faster where that is on offer, all else stays. */
export function answerDate(state: State, { id }: { id: string }): Draft {
  const { supplier, status, lines, express } = orderOf(state, id)
  const first = Math.min(...lines.filter(awaited).map((line) => line.due))
  if (status !== 'ordered' || !Number.isFinite(first)) throw new Refused('notOnTheWay', { order: id })
  const about = { order: id, supplier }
  if (first >= 0) return express === undefined ? new Draft(state).note('stays', [id], { ...about, day: first }) : new Draft(state).note('offers', [id, express.item], { ...about, item: express.item, quantity: express.quantity, day: express.due, freight: express.freight, restDay: first })
  return new Draft(state)
    .add({ table: 'purchases', id, set: { lines: lines.map((line) => (awaited(line) && line.due < 0 ? { ...line, was: line.was ?? line.due, due: 1 } : line)) } })
    .note('comes', [id, ...lines.map((line) => line.item)], { ...about, from: first, day: 1 })
}
