// What a purchase order brings: who could not go on as planned without it, what the stock looks like
// with it and without it, and in which places it finds room.
import { itemOf } from '../data/catalogue'
import type { Bin, Op, PurchaseLine, PurchaseOrder, State } from '../data/model'
import { places } from '../data/places'
import { coverage, horizon, plan, round, sum, type Coverage } from './plan'
import { placeFor, roomFor, type Held } from './stock'

/** The state as if this order had never been placed; what is in the racks from it is taken out again. */
export function without(state: State, { id, lines }: PurchaseOrder): State {
  const gone = lines.filter((line) => (line.received ?? 0) > 0).map((line): Bin =>
    ({ id: '', warehouse: 'hall2', item: line.item, quantity: -(line.received ?? 0), capacity: 0, state: 'free', lot: id, since: 0 }))
  return { ...state, bins: [...state.bins, ...gone], purchases: state.purchases.filter((order) => order.id !== id) }
}
/** The state as if it had been approved. */
export const approved = (state: State, { id }: PurchaseOrder): State => ({ ...state, purchases: state.purchases.map((order) => (order.id === id && order.status === 'approval' ? { ...order, status: 'ordered' } : order)) })

/** The day each demand is covered on, by order; Infinity while nothing on order covers it. */
function coveredOn({ stock, supplies, demands }: Coverage): Map<string, number> {
  let claimed = 0
  return new Map(demands.map(({ order, op, quantity }) => {
    claimed = round(claimed + quantity)
    let have = stock
    let day = have >= claimed ? 0 : Infinity
    for (const supply of supplies) {
      if (day !== Infinity) break
      have = round(have + supply.quantity)
      if (have >= claimed) day = supply.day
    }
    return [`${order} ${op}`, day]
  }))
}

/** What is still to come of a line. */
export const openOf = ({ quantity, received = 0 }: PurchaseLine): number => Math.max(0, round(quantity - received))
/** The lines the next truck brings: an order that was split comes in parts, and the one that is due first stands at the dock. */
export function nextPart({ lines }: Pick<PurchaseOrder, 'lines'>): PurchaseLine[] {
  const open = lines.filter((line) => openOf(line) > 0)
  const day = Math.max(0, Math.min(...open.map((line) => line.due)))
  return open.filter((line) => line.due <= day)
}

export const itemsOf = ({ lines }: Pick<PurchaseOrder, 'lines'>): string[] => [...new Set(lines.map((line) => line.item))]
/** The day it would be here if all went well: the one that was confirmed first, and today for what is overdue or stands at the gate. */
const wellOn = ({ status }: PurchaseOrder, { due, was = due }: PurchaseLine): number => (status === 'arrived' ? 0 : Math.max(0, was))
/** The customer orders that are late, or later, because it is not here on that day: not those that wait for something else anyway. */
export function delayedBy(state: State, order: PurchaseOrder): string[] {
  if (order.lines.every((line) => wellOn(order, line) === line.due)) return []
  const well = { ...order, lines: order.lines.map((line) => ({ ...line, due: wellOn(order, line) })) }
  const before = new Map(plan({ ...state, purchases: state.purchases.map((each) => (each.id === order.id ? well : each)) }).sales.map((sale) => [sale.order.id, sale.late]))
  return plan(state).sales.filter((sale) => sale.late > (before.get(sale.order.id) ?? 0)).map((sale) => sale.order.id)
}

export interface Hang {
  /** The order that needs it, for this operation, on this day. */
  order: string; op: Op; need: number
  /** `here`: how many of them this order brings; the others are in the racks or come with another one. */
  parts: { item: string; quantity: number; here: number }[]
  /** The day it can go on, when that is later than planned. */
  until: number | null
}
/** How many of each demand come with this order, when everybody is served in turn: what is in the racks first, then truck by truck. */
function broughtBy({ stock, supplies, demands }: Coverage, id: string): Map<string, number> {
  let at = stock
  const own = supplies.map(({ source, quantity }) => {
    const from = at
    at = round(at + quantity)
    return { source, from, to: at }
  }).filter(({ source }) => source === id)
  let claimed = 0
  return new Map(demands.map(({ order, op, quantity }) => {
    const [from, to] = [claimed, claimed = round(claimed + quantity)]
    return [`${order} ${op}`, sum(own, (supply) => Math.max(0, Math.min(to, supply.to) - Math.max(from, supply.from)))]
  }))
}
/** The orders that would have to wait longer without this one, the earliest need first. */
export function hangsOn(state: State, order: PurchaseOrder): Hang[] {
  const [before, after] = [without(state, order), approved(state, order)]
  const hangs = new Map<string, Hang>()
  // An order that comes in parts has two lines of one item, and one need of it.
  for (const item of itemsOf(order)) {
    const cover = coverage(after, item)
    const [there, missing, brought] = [coveredOn(cover), coveredOn(coverage(before, item)), broughtBy(cover, order.id)]
    for (const demand of cover.demands) {
      const key = `${demand.order} ${demand.op}`
      const on = there.get(key)!
      if (missing.get(key)! <= Math.max(on, demand.need)) continue
      const hang = hangs.get(key) ?? { order: demand.order, op: demand.op, need: demand.need, parts: [], until: null }
      hang.parts.push({ item, quantity: demand.quantity, here: brought.get(key)! })
      if (on > demand.need) hang.until = Math.max(on, hang.until ?? 0)
      hangs.set(key, hang)
    }
  }
  return [...hangs.values()].sort((left, right) => left.need - right.need || left.order.localeCompare(right.order))
}

export interface Reach {
  item: string
  /** What is left at the end of each day without this order, and with it. */
  before: number[]; after: number[]
  /** Working days the quantity lasts at the pace of the days the plan knows; null when nothing uses it. */
  lasts: number | null
  /** How many of them the days the plan knows ask for, with the reserve: more than that is bought ahead. */
  enough: number
}
export function reachOf(state: State, order: PurchaseOrder, item: string): Reach {
  const [before, after] = [coverage(without(state, order), item), coverage(approved(state, order), item)]
  const pace = sum(after.demands, (demand) => demand.quantity) / horizon
  const quantity = sum(order.lines.filter((line) => line.item === item), (line) => line.quantity)
  // What runs out before it is here is not what it is bought for.
  const from = Math.max(0, before.balance.findIndex((left, day) => left !== after.balance[day]))
  const enough = Math.max(0, round(itemOf(item).safety - Math.min(...before.balance.slice(from))))
  return { item, before: before.balance, after: after.balance, lasts: pace > 0 ? Math.round(quantity / pace) : null, enough }
}

/** A place in the racks and how many of the counted ones go there. */
export interface Put { bin: string; quantity: number }
/**
 * Where so many go: into the chosen places first; else into the one place that holds them all; else as
 * many as fit with their own kind and the rest into the empty places next to it. `over` finds no room.
 */
export function spread(bins: readonly Held[], item: string, quantity: number, chosen: readonly string[] = [], state: Bin['state'] = 'free'): { puts: Put[]; over: number } {
  const puts: Put[] = []
  let left = quantity
  function into(bin: string | undefined): void {
    if (bin === undefined || left <= 0 || puts.some((put) => put.bin === bin)) return
    const fits = Math.min(left, roomFor(bins, bin, item, state))
    if (fits <= 0) return
    puts.push({ bin, quantity: fits })
    left = round(left - fits)
  }
  for (const bin of chosen) into(bin)
  const own = ownOf(bins, item, state)
  const empty = emptyNear(bins, itemOf(item).id)
  if (left > 0) into([...own, ...empty].find((bin) => !puts.some((put) => put.bin === bin) && roomFor(bins, bin, item, state) >= left))
  for (const bin of [...own, ...empty]) into(bin)
  return { puts, over: left }
}

/** Where the same already lies. What waits to be looked at lies alone: laid to another lot it would go out with the measurement of that one. */
const ownOf = (bins: readonly Held[], item: string, state: Bin['state']): string[] => (state === 'free' ? bins.filter((bin) => bin.item === item && bin.warehouse === 'hall2' && bin.state === 'free').map((bin) => bin.id) : [])

/** The empty places of the hall, those of the item's own aisle first. */
export function emptyNear(bins: readonly Held[], item: string): string[] {
  const aisle = (bins.find((bin) => bin.item === item && bin.warehouse === 'hall2')?.id ?? placeFor(bins, item, 0) ?? 'A')[0]
  return places.filter((place) => place.warehouse === 'hall2' && !bins.some((bin) => bin.id === place.id)).sort((left, right) => Number(right.aisle === aisle) - Number(left.aisle === aisle)).map((place) => place.id)
}

/** The racks after these were put away: what the next line of the same delivery finds. */
export function filled(bins: readonly Held[], item: string, puts: readonly Put[], state: Bin['state'] = 'free'): Held[] {
  return puts.reduce<Held[]>((all, { bin, quantity }) => all.some((each) => each.id === bin)
    ? all.map((each) => (each.id === bin ? { ...each, quantity: round(each.quantity + quantity) } : each))
    : [...all, { id: bin, warehouse: 'hall2', item, quantity, capacity: itemOf(item).perBin, state }], [...bins])
}

/** One counted item: how many are good, how many are not, and the places somebody chose for each. */
export interface ToLay { item: string; good: number; bad: number; chosen: readonly string[]; apart?: readonly string[] }
export interface Laid { item: string; good: Put[]; bad: Put[]; /** How many find no room at all. */ over: number }
/** A whole delivery put away, line by line: what one of them took the next one does not get. */
export function layOut(bins: readonly Held[], lines: readonly ToLay[]): Laid[] {
  let now = [...bins]
  return lines.map(({ item, good, bad, chosen, apart: chosenApart = [] }) => {
    const free = spread(now, item, good, chosen)
    now = filled(now, item, free.puts)
    // What is damaged lies apart, never on top of the good ones.
    const apart = spread(now, item, bad, chosenApart, 'inspection')
    now = filled(now, item, apart.puts, 'inspection')
    return { item, good: free.puts, bad: apart.puts, over: round(free.over + apart.over) }
  })
}
/** The places one may choose instead: with room for this item and not taken by this delivery already. */
export function placesFor(bins: readonly Held[], item: string, taken: readonly string[], state: Bin['state'] = 'free'): { id: string; room: number; empty: boolean }[] {
  const own = ownOf(bins, item, state)
  const empty = emptyNear(bins, item)
  const near = empty.filter((id) => id[0] === empty[0]?.[0])
  return [...own, ...near].filter((id) => !taken.includes(id)).map((id) => ({ id, room: roomFor(bins, id, item, state), empty: !own.includes(id) })).filter(({ room }) => room > 0)
}
