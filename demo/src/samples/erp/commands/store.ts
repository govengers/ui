// Goods in and the racks: a delivery booked in, a lot released, stock moved and corrected.
import { itemOf } from '../data/catalogue'
import type { PurchaseLine, State } from '../data/model'
import { inHall, warehouseOf } from '../data/places'
import { Draft, nextId } from '../rules/changes'
import { round, sum } from '../rules/plan'
import { Refused } from '../rules/refused'
import { isWithin, measuredIn, put, roomFor, takeFrom } from '../rules/stock'

/** The truck is here, earlier or later than announced: somebody at the gate says at which dock it stands. */
export function registerArrival(state: State, { id, dock }: { id: string; dock: number }, at: string): Draft {
  const order = state.purchases.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  if (order.status !== 'ordered') throw new Refused('notOnTheWay', { order: id })
  const taken = state.purchases.find((each) => each.status === 'arrived' && each.dock === dock)
  if (taken !== undefined) throw new Refused('dockTaken', { order: taken.id, dock })
  return new Draft(state).add({ table: 'purchases', id, set: { status: 'arrived', dock, arrivedAt: at } }).note('arrived', [id, ...order.lines.map((line) => line.item)], { dock, supplier: order.supplier })
}

export interface Counted { item: string; bin: string; quantity: number; damaged: boolean }
/** What was counted goes into the racks. `rest`: what is missing comes later, or never. */
export function bookReceipt(state: State, { id, counted, rest }: { id: string; counted: readonly Counted[]; rest: 'later' | 'close' }): Draft {
  const order = state.purchases.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  if (order.status !== 'arrived' && order.status !== 'ordered') throw new Refused('notHere', { order: id })
  const lines = counted.filter((line) => line.quantity > 0)
  if (lines.length === 0) throw new Refused('nothingCounted')
  const draft = new Draft(state)
  for (const line of lines) {
    if (!order.lines.some((each) => each.item === line.item)) throw new Refused('notInDelivery', { item: line.item, order: id })
    put(draft, line.bin, line.item, line.quantity, { lot: id, ...(line.damaged ? { state: 'inspection' } : {}) })
    draft.note(line.damaged ? 'damaged' : 'booked', [id, line.item, line.bin], { quantity: line.quantity, unit: itemOf(line.item).unit, item: line.item, bin: line.bin })
  }
  const after = order.lines.map((line): PurchaseLine => {
    const received = round((line.received ?? 0) + sum(lines.filter((each) => each.item === line.item), (each) => each.quantity))
    const open = received < line.quantity
    return { ...line, received, ...(open && rest === 'later' ? { due: itemOf(line.item).lead ?? 1 } : {}) }
  })
  const later = rest === 'later' && after.some((line) => (line.received ?? 0) < line.quantity)
  return draft.add({ table: 'purchases', id, set: { status: later ? 'ordered' : 'received', lines: after, ...(later ? { dock: undefined, arrivedAt: undefined, announced: undefined } : {}) } })
}

/** A lot that measured well is free for production. */
export function releaseInspection(state: State, { bin: place }: { bin: string }): Draft {
  const bin = state.bins.find((each) => each.id === place)
  if (bin?.state !== 'inspection') throw new Refused('notInspected', { bin: place })
  const measured = measuredIn(state.inspections, bin)
  if (measured && !isWithin(measured)) throw new Refused('outOfLimits', { bin: place, lot: measured.id })
  const data = { quantity: bin.quantity, unit: itemOf(bin.item).unit, bin: place, lot: bin.lot }
  return new Draft(state).add({ table: 'bins', id: place, set: { state: 'free' } }).note('fix.release', [place, bin.item], data)
}

/** Within a building at once; between the two the truck takes it, and it is there tomorrow. */
export function moveStock(state: State, { from, to, quantity }: { from: string; to: string; quantity: number }): Draft {
  if (from === to) throw new Refused('samePlace')
  if (quantity <= 0) throw new Refused('nothingCounted')
  const draft = new Draft(state)
  const bin = takeFrom(draft, from, quantity)
  const data = { quantity, unit: itemOf(bin.item).unit, item: bin.item, from, bin: to }
  if (warehouseOf(from) !== warehouseOf(to)) {
    if (warehouseOf(to) === undefined) throw new Refused('noPlace', { bin: to })
    // Nobody can use it over there, and what is measured stays with who measures it.
    if (bin.state === 'inspection') throw new Refused('notReleased', { bin: from, lot: bin.lot })
    const room = roomFor(state.bins, to, bin.item, 'free', state.transfers)
    if (quantity > room) throw new Refused('noRoom', { bin: to, quantity: room, unit: itemOf(bin.item).unit })
    const id = nextId('TR', state.transfers)
    draft.add({ table: 'transfers', insert: { id, item: bin.item, quantity, due: 1, from, to, done: false } })
    return draft.note(inHall(to) ? 'fix.transfer' : 'sentAway', [from, to, bin.item, id], { ...data, order: id, bin: from, day: 1 })
  }
  put(draft, to, bin.item, quantity, { lot: bin.lot, state: bin.state })
  return draft.note('movedStock', [from, to, bin.item], data)
}

/** `before` is what the books said to the one who counted: when they have moved on since, his number says something else. */
export function correctStock(state: State, { bin: place, item, quantity, before, reason }: { bin: string; /** What was counted: another thing may lie there by now. In a place the books call empty it is what was found. */ item?: string | undefined; quantity: number; before?: number | undefined; reason: string }): Draft {
  const bin = state.bins.find((each) => each.id === place)
  if (bin === undefined) {
    if (item === undefined) throw new Refused('gone', { order: place })
    // Somebody has taken the rest while it was counted: what he counted is not there any more.
    if ((before ?? 0) !== 0) throw new Refused('booksMoved', { bin: place, quantity: 0, unit: itemOf(item).unit })
    if (reason.trim() === '') throw new Refused('reasonMissing')
    if (quantity <= 0) throw new Refused('nothingCounted')
    const draft = new Draft(state)
    put(draft, place, item, quantity, { lot: '' })
    return draft.note('corrected', [place, item], { item, bin: place, before: 0, quantity, unit: itemOf(item).unit, reason: reason.trim() })
  }
  if (item !== undefined && item !== bin.item) throw new Refused('otherItem', { bin: place, item: bin.item })
  if (before !== undefined && before !== bin.quantity) throw new Refused('booksMoved', { bin: place, quantity: bin.quantity, unit: itemOf(bin.item).unit })
  if (reason.trim() === '') throw new Refused('reasonMissing')
  if (quantity > bin.capacity) throw new Refused('noRoom', { bin: place, quantity: round(bin.capacity - bin.quantity), unit: itemOf(bin.item).unit })
  if (quantity === bin.quantity) throw new Refused('sameCount', { bin: place })
  return new Draft(state).add(quantity === 0 ? { table: 'bins', remove: place } : { table: 'bins', id: place, set: { quantity } })
    .note('corrected', [place, bin.item], { item: bin.item, bin: place, before: bin.quantity, quantity, unit: itemOf(bin.item).unit, reason: reason.trim() })
}
