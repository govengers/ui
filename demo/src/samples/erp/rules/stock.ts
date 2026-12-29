// Taking from the racks and putting into them. The commands of receiving, stock, shipping and the
// shop floor all go through here, so a place never holds two items or more than it can.
import { itemOf } from '../data/catalogue'
import type { Bin, Inspection, Transfer } from '../data/model'
import { places, warehouseOf } from '../data/places'
import type { Draft } from './changes'
import { round, sum } from './plan'
import { Refused } from './refused'

/** What one has to know of a place to say whether something fits in. */
export type Held = Pick<Bin, 'id' | 'warehouse' | 'item' | 'quantity' | 'capacity' | 'state'>

function set(draft: Draft, bin: Bin, quantity: number): void {
  draft.add(quantity === 0 ? { table: 'bins', remove: bin.id } : { table: 'bins', id: bin.id, set: { quantity } })
}

/**
 * From which places of the hall so much comes, the oldest lot first. `leave`: so much lies in front of it and
 * belongs to those who need it sooner; what a person is told to fetch and what the books take is the same.
 */
export function picks(bins: readonly Bin[], item: string, quantity: number, leave = 0): { bin: Bin; quantity: number }[] {
  const found: { bin: Bin; quantity: number }[] = []
  let [skip, left] = [leave, quantity]
  for (const bin of bins.filter((each) => each.item === item && each.warehouse === 'hall2' && each.state === 'free').sort((one, other) => one.since - other.since)) {
    const taken = Math.min(left, round(bin.quantity - Math.min(skip, bin.quantity)))
    skip = round(Math.max(0, skip - bin.quantity))
    if (taken > 0) found.push({ bin, quantity: taken })
    left = round(left - taken)
  }
  return found
}
export function take(draft: Draft, item: string, quantity: number, leave = 0): void {
  const found = picks(draft.state.bins, item, quantity, leave)
  const have = sum(found, (each) => each.quantity)
  // Somebody has taken what the others left: then it comes from wherever there is some.
  if (have < quantity && leave > 0) return take(draft, item, quantity)
  if (have < quantity) throw new Refused('noStock', { item, quantity: have, unit: itemOf(item).unit })
  for (const { bin, quantity: from } of found) set(draft, bin, round(bin.quantity - from))
}
export function takeFrom(draft: Draft, place: string, quantity: number): Bin {
  const bin = draft.state.bins.find((each) => each.id === place)
  if (bin === undefined || bin.quantity < quantity) throw new Refused('notInBin', { bin: place, quantity: bin?.quantity ?? 0 })
  set(draft, bin, round(bin.quantity - quantity))
  return bin
}

/** On the truck between the buildings, with a place at its end. */
export type Coming = Pick<Transfer, 'item' | 'quantity' | 'to' | 'done'>
/** What still fits into a place for this item; 0 when something else lies there. What the truck brings tomorrow has its room already. */
export function roomFor(bins: readonly Held[], place: string, item: string, state: Bin['state'] = 'free', coming: readonly Coming[] = []): number {
  const bin = bins.find((each) => each.id === place)
  const due = coming.filter(({ to, done }) => to === place && !done)
  if ((bin && (bin.item !== item || bin.state !== state)) || due.some((each) => each.item !== item || state !== 'free')) return 0
  return round((bin?.capacity ?? itemOf(item).perBin) - (bin?.quantity ?? 0) - sum(due, ({ quantity }) => quantity))
}
/** What two deliveries laid together is of both lots: a search finds it by either, and nobody has to guess whose numbers these are. */
const lotsOf = (...lots: readonly string[]): string => [...new Set(lots.flatMap((lot) => lot.split(', ')).filter(Boolean))].join(', ')
/** What was measured is about the lot, wherever it was moved since. Of several the one outside its limits counts. */
export const isWithin = ({ measured, lower, upper }: Pick<Inspection, 'measured' | 'lower' | 'upper'>): boolean => measured >= lower && measured <= upper
export const measuredIn = (inspections: readonly Inspection[], { lot }: Pick<Bin, 'lot'>): Inspection | undefined =>
  inspections.filter(({ id }) => lot.split(', ').includes(id)).sort((left, right) => Number(isWithin(left)) - Number(isWithin(right)))[0]
export function put(draft: Draft, place: string, item: string, quantity: number, { lot, state = 'free' }: { lot: string; state?: Bin['state'] }): void {
  const warehouse = warehouseOf(place)
  if (warehouse === undefined) throw new Refused('noPlace', { bin: place })
  const bin = draft.state.bins.find((each) => each.id === place)
  if (bin !== undefined && (bin.item !== item || bin.state !== state)) throw new Refused('otherItem', { bin: place, item: bin.item })
  const room = roomFor(draft.state.bins, place, item, state, draft.state.transfers)
  if (quantity > room) throw new Refused('noRoom', { bin: place, quantity: room, unit: itemOf(item).unit })
  draft.add(bin === undefined
    ? { table: 'bins', insert: { id: place, warehouse, item, quantity, capacity: itemOf(item).perBin, state, lot, since: 0 } }
    : { table: 'bins', id: place, set: { quantity: round(bin.quantity + quantity), lot: lotsOf(bin.lot, lot) } })
}
/** Where to put it: with its own kind first, then the first empty place of the same aisle, then any. */
export function placeFor(bins: readonly Held[], item: string, quantity: number, warehouse: Bin['warehouse'] = 'hall2', coming: readonly Coming[] = []): string | undefined {
  const own = bins.filter((bin) => bin.item === item && bin.warehouse === warehouse && bin.state === 'free').map((bin) => bin.id)
  const aisle = own[0]?.[0]
  const empty = places.filter((place) => place.warehouse === warehouse && !bins.some((bin) => bin.id === place.id)).sort((left, right) => Number(right.aisle === aisle) - Number(left.aisle === aisle)).map((place) => place.id)
  return [...own, ...empty].find((place) => roomFor(bins, place, item, 'free', coming) >= quantity)
}
