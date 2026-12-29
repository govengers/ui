// Taking from the racks and putting into them. The commands of receiving, stock, shipping and the
// shop floor all go through here, so a place never holds two items or more than it can.
import { itemOf } from '../data/catalogue'
import type { Bin } from '../data/model'
import { places, warehouseOf } from '../data/places'
import type { Draft } from './changes'
import { round, sum } from './plan'
import { Refused } from './refused'

/** What one has to know of a place to say whether something fits in. */
export type Held = Pick<Bin, 'id' | 'warehouse' | 'item' | 'quantity' | 'capacity' | 'state'>

function set(draft: Draft, bin: Bin, quantity: number): void {
  draft.add(quantity === 0 ? { table: 'bins', remove: bin.id } : { table: 'bins', id: bin.id, set: { quantity } })
}

/** Out of the hall, the oldest lot first. */
export function take(draft: Draft, item: string, quantity: number): void {
  const bins = draft.state.bins.filter((bin) => bin.item === item && bin.warehouse === 'hall2' && bin.state === 'free').sort((left, right) => left.since - right.since)
  const have = sum(bins, (bin) => bin.quantity)
  if (have < quantity) throw new Refused('noStock', { item, quantity: have, unit: itemOf(item).unit })
  let left = quantity
  for (const bin of bins) {
    const from = Math.min(left, bin.quantity)
    if (from > 0) set(draft, bin, round(bin.quantity - from))
    left = round(left - from)
  }
}
export function takeFrom(draft: Draft, place: string, quantity: number): Bin {
  const bin = draft.state.bins.find((each) => each.id === place)
  if (bin === undefined || bin.quantity < quantity) throw new Refused('notInBin', { bin: place, quantity: bin?.quantity ?? 0 })
  set(draft, bin, round(bin.quantity - quantity))
  return bin
}

/** What still fits into a place for this item; 0 when something else lies there. */
export function roomFor(bins: readonly Held[], place: string, item: string, state: Bin['state'] = 'free'): number {
  const bin = bins.find((each) => each.id === place)
  if (bin === undefined) return itemOf(item).perBin
  return bin.item === item && bin.state === state ? round(bin.capacity - bin.quantity) : 0
}
/** What two deliveries laid together is of both lots: a search finds it by either, and nobody has to guess whose numbers these are. */
const lotsOf = (...lots: readonly string[]): string => [...new Set(lots.flatMap((lot) => lot.split(', ')))].join(', ')
export function put(draft: Draft, place: string, item: string, quantity: number, { lot, state = 'free' }: { lot: string; state?: Bin['state'] }): void {
  const warehouse = warehouseOf(place)
  if (warehouse === undefined) throw new Refused('noPlace', { bin: place })
  const bin = draft.state.bins.find((each) => each.id === place)
  if (bin !== undefined && (bin.item !== item || bin.state !== state)) throw new Refused('otherItem', { bin: place, item: bin.item })
  const room = roomFor(draft.state.bins, place, item, state)
  if (quantity > room) throw new Refused('noRoom', { bin: place, quantity: room, unit: itemOf(item).unit })
  draft.add(bin === undefined
    ? { table: 'bins', insert: { id: place, warehouse, item, quantity, capacity: itemOf(item).perBin, state, lot, since: 0 } }
    : { table: 'bins', id: place, set: { quantity: round(bin.quantity + quantity), lot: lotsOf(bin.lot, lot) } })
}
/** Where to put it: with its own kind first, then the first empty place of the same aisle, then any. */
export function placeFor(bins: readonly Held[], item: string, quantity: number, warehouse: Bin['warehouse'] = 'hall2'): string | undefined {
  const own = bins.filter((bin) => bin.item === item && bin.warehouse === warehouse && bin.state === 'free').map((bin) => bin.id)
  const aisle = own[0]?.[0]
  const empty = places.filter((place) => place.warehouse === warehouse && !bins.some((bin) => bin.id === place.id)).sort((left, right) => Number(right.aisle === aisle) - Number(left.aisle === aisle)).map((place) => place.id)
  return [...own, ...empty].find((place) => roomFor(bins, place, item) >= quantity)
}
