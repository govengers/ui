// Sales orders: drafted, confirmed with a date that holds, shipped, called off.
import { customers, isMade, itemOf } from '../data/catalogue'
import type { SalesLine, SalesOrder, State } from '../data/model'
import { Draft, nextId } from '../rules/changes'
import { plan, sum } from '../rules/plan'
import { book, dayOfWork, offersFor, ordered, splitAt, type Choice } from '../rules/promise'
import { Refused } from '../rules/refused'
import { take } from '../rules/stock'

const orderOf = (state: State, id: string): SalesOrder => {
  const order = state.sales.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  return order
}

export interface SalesInput {
  id?: string | undefined; customer: string; /** The customer's own number for it; empty for none. */ reference?: string | undefined; wanted: number | null; by: string
  /** Without a price it is the one of the list. */
  lines: readonly { item: string; quantity: number; price?: number | undefined }[]
}
/**
 * Another quantity of something on an order that is confirmed. What the saw has begun stays as it is, the rest fills the
 * production orders that are planned; what they have no day for gets one of its own, and one that is left with nothing goes.
 */
function resized(draft: Draft, id: string, same: readonly [SalesLine, ...SalesLine[]], quantity: number): SalesLine[] {
  const [first] = same
  // What has left stays as it was delivered.
  if (first.gone) return [...same]
  if (first.made === undefined) return [{ ...first, quantity }]
  const begun = same.filter((line) => draft.state.production.some((each) => each.id === line.made && each.made.saw > 0))
  let left = quantity - sum(begun, (line) => line.quantity)
  if (left < 0) throw new Refused('begun', { order: begun.at(-1)!.made! })
  const lines = same.flatMap((line) => {
    if (begun.includes(line)) return [line]
    const now = Math.min(left, dayOfWork(line.item))
    left -= now
    draft.add(now > 0 ? { table: 'production', id: line.made!, set: { quantity: now } } : { table: 'production', remove: line.made! })
    return now > 0 ? [{ ...line, quantity: now }] : []
  })
  const more = left > 0 ? book(draft, id, [{ ...first, quantity: left }]).lines : []
  return [...lines, ...more.map((line) => ({ ...first, ...line }))]
}

const numbered = (reference: string | undefined): Pick<SalesOrder, 'reference'> => (reference === undefined ? {} : { reference: reference.trim() })

/** A new draft, a changed one, or other quantities on a confirmed order: one line for each thing that was ordered, as `ordered()` has them. */
export function saveSalesOrder(state: State, { id, customer, reference, wanted, lines, by }: SalesInput): Draft {
  if (!customers.some((each) => each.id === customer)) throw new Refused('noCustomer')
  const wished = lines.filter((line) => line.quantity > 0).map(({ item, quantity, price }): SalesLine => ({ item, quantity, price: price ?? itemOf(item).price ?? 0 }))
  const draft = new Draft(state)
  if (id === undefined) {
    const next = nextId('SO', state.sales)
    return draft.add({ table: 'sales', insert: { id: next, customer, ...numbered(reference), status: 'draft', promised: null, wanted, by, lines: wished } }).note('drafted', [next], { order: next })
  }
  const order = orderOf(state, id)
  if (order.status === 'draft') return draft.add({ table: 'sales', id, set: { customer, ...numbered(reference), wanted, lines: wished } }).note('changed', [id])
  if (order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
  if (wished.length === 0) throw new Refused('noLines')
  const kept = ordered(order.lines).flatMap((same, index): SalesLine[] => {
    const wish = lines[index]
    return wish?.item !== same[0].item || wish.quantity <= 0 || wish.quantity === sum(same, (line) => line.quantity) ? same : resized(draft, id, same, wish.quantity)
  })
  draft.add({ table: 'sales', id, set: { lines: kept } }).note('changed', [id])
  for (const line of kept) if (line.made !== undefined && !order.lines.some(({ made }) => made === line.made)) draft.note('planned', [line.made, id], { order: line.made, quantity: line.quantity, item: line.item })
  return draft
}

const contentOf = ({ customer, reference = '', wanted, lines }: Pick<SalesInput, 'customer' | 'reference' | 'wanted' | 'lines'>): string => JSON.stringify([customer, reference, wanted, lines.map(({ item, quantity, price }) => [item, quantity, price ?? itemOf(item).price])])

/**
 * The draft becomes an order: its production is planned, its parts are claimed, its date is given. What stands in
 * the form and is not saved yet (`content`, for a new order without an id) goes along, and one step takes all of it back.
 */
export function confirmSalesOrder(state: State, { id, choice, content, days }: { id?: string | undefined; choice: Choice; content?: Omit<SalesInput, 'id'> | undefined; /** The days somebody saw when he said yes: others are no yes. */ days?: readonly number[] | undefined }): Draft {
  if (content !== undefined && (id === undefined || contentOf(orderOf(state, id)) !== contentOf(content))) {
    const saved = saveSalesOrder(state, { ...content, id })
    return new Draft(state).add(...saved.changes, ...confirm(saved.state, id ?? saved.state.sales.at(-1)!.id, choice, days).changes)
  }
  if (id === undefined) throw new Refused('noLines')
  return confirm(state, id, choice, days)
}

function confirm(state: State, id: string, choice: Choice, days?: readonly number[]): Draft {
  const order = orderOf(state, id)
  if (order.status !== 'draft') throw new Refused('notDraft', { order: id })
  if (order.lines.length === 0) throw new Refused('noLines')
  const offer = offersFor(state, order.lines, order.wanted).offers.find((each) => each.choice === choice)
  if (offer === undefined || (days !== undefined && offer.deliveries.map(({ day }) => day).join() !== days.join())) throw new Refused('offerGone', { order: id })
  const draft = new Draft(state)
  const [first, last] = [offer.deliveries[0]!, offer.deliveries.at(-1)!]
  let lines: SalesLine[]
  if (choice === 'split') {
    const [now, later] = splitAt(order.lines, first.pieces)
    lines = [...book(draft, id, now).lines.map((line) => ({ ...line, promised: first.day })), ...book(draft, id, later).lines.map((line) => ({ ...line, promised: last.day }))]
  } else {
    lines = book(draft, id, order.lines).lines
  }
  draft.add({ table: 'sales', id, set: { status: 'confirmed', promised: last.day, lines } }).note('confirmed', [id], { day: last.day })
  for (const line of lines) if (line.made !== undefined) draft.note('planned', [line.made, id], { order: line.made, quantity: line.quantity, item: line.item })
  return draft
}

export function shipSalesOrder(state: State, { id }: { id: string }): Draft {
  const order = orderOf(state, id)
  const trucks = plan(state).sales.find((each) => each.order.id === id)!.trucks.filter(({ gone }) => !gone)
  const ready = trucks.filter((truck) => truck.ready)
  if (order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
  if (ready.length === 0) throw new Refused('notReady', { order: id, day: Math.min(...trucks.map(({ ship }) => ship)) })
  const leaves = (line: SalesLine): boolean => !line.gone && ready.some(({ wish }) => wish === (line.promised ?? order.promised ?? 0))
  const draft = new Draft(state)
  for (const line of order.lines) if (leaves(line) && line.made === undefined && !isMade(line.item)) take(draft, line.item, line.quantity)
  if (ready.length < trucks.length) return draft.add({ table: 'sales', id, set: { lines: order.lines.map((line) => (leaves(line) ? { ...line, gone: true as const } : line)) } }).note('shippedPart', [id])
  return draft.add({ table: 'sales', id, set: { status: 'shipped' } }).note('shipped', [id])
}

/** A draft goes; an order is called off, and what is made for it is made for stock, after every customer. What has left already stays sold. */
export function cancelSalesOrder(state: State, { id }: { id: string }): Draft {
  const order = orderOf(state, id)
  if (order.status === 'draft') return new Draft(state).add({ table: 'sales', remove: id })
  if (order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
  const gone = order.lines.filter((line) => line.gone)
  const draft = new Draft(state).add({ table: 'sales', id, set: gone.length > 0 ? { status: 'shipped', lines: gone } : { status: 'cancelled' } }).note('cancelled', [id])
  for (const line of order.lines) if (line.made !== undefined && !line.gone) draft.add({ table: 'production', id: line.made, set: { order: undefined } }).note('forStock', [line.made])
  return draft
}
