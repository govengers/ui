// Sales orders: drafted, confirmed with a date that holds, shipped, called off.
import { customers, isMade, itemOf } from '../data/catalogue'
import type { SalesLine, SalesOrder, State } from '../data/model'
import { Draft, nextId } from '../rules/changes'
import { plan } from '../rules/plan'
import { book, dayOfWork, offersFor, splitAt, type Choice } from '../rules/promise'
import { Refused } from '../rules/refused'
import { take } from '../rules/stock'

const orderOf = (state: State, id: string): SalesOrder => {
  const order = state.sales.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  return order
}

export interface SalesInput {
  id?: string | undefined; customer: string; wanted: number | null; by: string
  /** Without a price it is the one of the list. */
  lines: readonly { item: string; quantity: number; price?: number | undefined }[]
}
/** A new draft, a changed one, or other quantities on an order nobody has begun. */
export function saveSalesOrder(state: State, { id, customer, wanted, lines, by }: SalesInput): Draft {
  if (!customers.some((each) => each.id === customer)) throw new Refused('noCustomer')
  const wished = lines.filter((line) => line.quantity > 0).map(({ item, quantity, price }): SalesLine => ({ item, quantity, price: price ?? itemOf(item).price ?? 0 }))
  const draft = new Draft(state)
  if (id === undefined) {
    const next = nextId('SO', state.sales)
    return draft.add({ table: 'sales', insert: { id: next, customer, status: 'draft', promised: null, wanted, by, lines: wished } }).note('drafted', [next], { order: next })
  }
  const order = orderOf(state, id)
  if (order.status === 'draft') return draft.add({ table: 'sales', id, set: { customer, wanted, lines: wished } }).note('changed', [id])
  if (order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
  if (wished.length === 0) throw new Refused('noLines')
  const added: string[] = []
  // Line by line: two deliveries have the same item twice.
  const kept = order.lines.flatMap((line, index): SalesLine[] => {
    const wish = lines[index]
    if (wish?.item !== line.item || wish.quantity <= 0 || wish.quantity === line.quantity) return [line]
    const made = state.production.find((each) => each.id === line.made)
    if (made === undefined) return [{ ...line, quantity: wish.quantity }]
    if (made.made.saw > 0) throw new Refused('begun', { order: made.id })
    // What its production order has no day for gets one of its own.
    const quantity = Math.min(wish.quantity, dayOfWork(line.item))
    draft.add({ table: 'production', id: made.id, set: { quantity } })
    const more = quantity === wish.quantity ? [] : book(draft, id, [{ ...line, quantity: wish.quantity - quantity }]).lines
    added.push(...more.flatMap((each) => each.made ?? []))
    return [{ ...line, quantity }, ...more.map((each) => (line.promised === undefined ? each : { ...each, promised: line.promised }))]
  })
  draft.add({ table: 'sales', id, set: { lines: kept } }).note('changed', [id])
  for (const line of kept) if (line.made !== undefined && added.includes(line.made)) draft.note('planned', [line.made, id], { order: line.made, quantity: line.quantity, item: line.item })
  return draft
}

const contentOf = ({ customer, wanted, lines }: Pick<SalesInput, 'customer' | 'wanted' | 'lines'>): string => JSON.stringify([customer, wanted, lines.map(({ item, quantity, price }) => [item, quantity, price ?? itemOf(item).price])])

/**
 * The draft becomes an order: its production is planned, its parts are claimed, its date is given. What stands in
 * the form and is not saved yet (`content`, for a new order without an id) goes along, and one step takes all of it back.
 */
export function confirmSalesOrder(state: State, { id, choice, content }: { id?: string | undefined; choice: Choice; content?: Omit<SalesInput, 'id'> | undefined }): Draft {
  if (content !== undefined && (id === undefined || contentOf(orderOf(state, id)) !== contentOf(content))) {
    const saved = saveSalesOrder(state, { ...content, id })
    return new Draft(state).add(...saved.changes, ...confirm(saved.state, id ?? saved.state.sales.at(-1)!.id, choice).changes)
  }
  if (id === undefined) throw new Refused('noLines')
  return confirm(state, id, choice)
}

function confirm(state: State, id: string, choice: Choice): Draft {
  const order = orderOf(state, id)
  if (order.status !== 'draft') throw new Refused('notDraft', { order: id })
  if (order.lines.length === 0) throw new Refused('noLines')
  const offer = offersFor(state, order.lines, order.wanted).offers.find((each) => each.choice === choice)
  if (offer === undefined) throw new Refused('offerGone', { order: id })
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
  const { state: now, ship } = plan(state).sales.find((each) => each.order.id === id)!
  if (now !== 'ready') throw new Refused(order.status === 'confirmed' ? 'notReady' : 'notOpen', { order: id, ...(ship === null ? {} : { day: ship }) })
  const draft = new Draft(state)
  for (const line of order.lines) if (line.made === undefined && !isMade(line.item)) take(draft, line.item, line.quantity)
  return draft.add({ table: 'sales', id, set: { status: 'shipped' } }).note('shipped', [id])
}

/** A draft goes; an order is called off, and what is made for it is made for stock, after every customer. */
export function cancelSalesOrder(state: State, { id }: { id: string }): Draft {
  const order = orderOf(state, id)
  if (order.status === 'draft') return new Draft(state).add({ table: 'sales', remove: id })
  if (order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
  const draft = new Draft(state).add({ table: 'sales', id, set: { status: 'cancelled' } }).note('cancelled', [id])
  for (const line of order.lines) if (line.made !== undefined) draft.add({ table: 'production', id: line.made, set: { order: undefined } }).note('forStock', [line.made])
  return draft
}
