// What helps against a shortage, worked out from the state: stock elsewhere, a supplier's offer, a
// second source, a lot that waits for its release, an operation that can wait a day, an order.
// A fix is a list of changes, so trying one and doing one are the same thing.
import { itemOf, suppliers } from '../data/catalogue'
import { ops, type Op, type ProductionOrder, type State } from '../data/model'
import { Draft, nextId, type Change } from './changes'
import { freightFor, proposalFor } from './buying'
import { coverage, plan, round, sum, type Coverage, type Plan } from './plan'
import { isWithin, measuredIn } from './stock'

export type FixKind = 'release' | 'transfer' | 'express' | 'second' | 'later' | 'order'
export interface Fix {
  key: FixKind
  /** Fills the sentence of its kind (messages `erp.fix`). */
  data: Record<string, string | number>
  /** The working day it takes effect. */
  day: number
  /** What it costs on top; an order costs what is ordered. */
  cost: number
  /** Asked of the state it meets: two fixes together must not hand out the same number twice. */
  changes(state: State): Change[]
}

/** The operation of the last order that waits for this part and may be a day late without its customer noticing. */
function later(state: State, cover: Coverage): Fix[] {
  const candidates = cover.demands.filter((demand) => demand.covered > demand.need).flatMap((demand) => {
    const order = state.production.find((each) => each.id === demand.order)
    if (order === undefined || order.made[demand.op] > 0) return []
    const promised = state.sales.find((each) => each.id === order.order)?.promised
    const slack = promised === undefined || promised === null ? Infinity : promised - (order.day.pack + 1)
    return slack >= 1 ? [{ order, demand, by: Math.min(slack, demand.covered - demand.need) }] : []
  })
  const last = candidates.at(-1)
  if (last === undefined) return []
  const { order, demand: { op, need }, by } = last
  return [{ key: 'later', day: need + by, cost: 0, data: { order: order.id, op, by, stock: order.order === undefined ? 1 : 0 }, changes: () => shift(order, op, need + by) }]
}

/** The operation goes to that day, the ones after it at least a day after each other. */
export function shift(order: ProductionOrder, op: Op, to: number): Change[] {
  const day = { ...order.day }
  let before = -Infinity
  let moving = false
  for (const each of ops) {
    moving ||= each === op
    if (moving) day[each] = each === op ? to : Math.max(day[each], before + 1)
    before = day[each]
  }
  return [{ table: 'production', id: order.id, set: { day } }]
}

export function fixesFor(state: State, item: string): Fix[] {
  const cover = coverage(state, item)
  if (cover.short === 0) return []
  const { second, unit } = itemOf(item)
  const fixes: Fix[] = []

  const good = state.bins.filter((bin) => { const lot = measuredIn(state.inspections, bin); return bin.item === item && bin.state === 'inspection' && lot !== undefined && isWithin(lot) })
  if (good.length > 0) {
    fixes.push({ key: 'release', day: 0, cost: 0, data: { quantity: sum(good, (bin) => bin.quantity), unit, bin: good.map((bin) => bin.id).join(', '), lot: good[0]!.lot }, changes: () => good.map((bin) => ({ table: 'bins', id: bin.id, set: { state: 'free' } })) })
  }
  for (const bin of state.bins.filter((each) => each.item === item && each.warehouse === 'dockside' && each.state === 'free' && each.quantity > 0)) {
    fixes.push({ key: 'transfer', day: 1, cost: 0, data: { quantity: bin.quantity, unit, bin: bin.id }, changes: (now) => [
      { table: 'bins', remove: bin.id },
      { table: 'transfers', insert: { id: nextId('TR', now.transfers), item, quantity: bin.quantity, due: 1, from: bin.id, to: 'hall2', done: false } },
    ] })
  }
  for (const order of state.purchases) {
    const offer = order.express
    const line = order.lines.find((each) => each.item === item)
    if (offer?.item !== item || line === undefined || order.status !== 'ordered') continue
    const { was: _, ...kept } = line
    fixes.push({ key: 'express', day: offer.due, cost: offer.freight, data: { order: order.id, quantity: offer.quantity, unit, rest: line.quantity - offer.quantity, restDay: line.due }, changes: () => [
      { table: 'purchases', id: order.id, set: {
        lines: order.lines.flatMap((each) => (each === line ? [{ ...kept, quantity: offer.quantity, due: offer.due }, { ...line, quantity: line.quantity - offer.quantity }] : [each])),
        charges: [...order.charges, { kind: 'express', amount: offer.freight }], express: undefined,
      } },
    ] })
  }
  if (second !== undefined && !state.purchases.some((order) => order.supplier === second.supplier && order.status !== 'received')) {
    const goods = round(second.price * second.quantity)
    const freight = freightFor(second.supplier, goods)
    fixes.push({ key: 'second', day: second.lead, cost: round((second.price - itemOf(item).cost) * second.quantity + freight), data: { quantity: second.quantity, unit, supplier: second.supplier, price: second.price, more: round(second.price - itemOf(item).cost), amount: round(goods + freight), freight }, changes: (now) => [
      { table: 'purchases', insert: { id: nextId('PO', now.purchases), supplier: second.supplier, status: 'ordered', by: 'marit', charges: freight > 0 ? [{ kind: 'freight', amount: freight }] : [], lines: [{ item, quantity: second.quantity, price: second.price, due: second.lead }] } },
    ] })
  }
  fixes.push(...later(state, cover))

  // Only when nothing that is on its way covers it: ordered today it comes in time or not at all.
  const proposal = proposalFor(state, item)
  if (cover.balance.at(-1)! < 0 && proposal !== undefined) {
    const { freight } = suppliers.find((each) => each.id === proposal.supplier)!
    const extra = proposal.freeFreight ? 0 : freight
    // What the supplier will ask for, freight included: the same sum stands on the purchase order.
    fixes.push({ key: 'order', day: itemOf(item).lead!, cost: round(proposal.amount + extra), data: { quantity: proposal.quantity, unit, supplier: proposal.supplier, amount: proposal.amount, freight: extra }, changes: (now) => [
      { table: 'purchases', insert: { id: nextId('PO', now.purchases), supplier: proposal.supplier, status: 'ordered', by: 'marit', charges: proposal.freeFreight ? [] : [{ kind: 'freight', amount: freight }], lines: [{ item, quantity: proposal.quantity, price: itemOf(item).cost, due: itemOf(item).lead! }] } },
    ] })
  }
  return fixes
}

export const withFixes = (state: State, picks: readonly Fix[]): Draft => picks.reduce((draft, fix) => draft.add(...fix.changes(draft.state)), new Draft(state))

/** The orders this part alone makes late. */
export const lateFor = ({ sales }: Plan, item: string): Plan['sales'] => sales.filter((each) => each.late > 0 && each.because.includes(item))

/**
 * The cheapest mix: fewest late orders behind this part, then no gap left, then the least cost, then
 * the fewest changes. Four fixes are 16 mixes, so all of them are tried.
 */
export function cheapest(state: State, item: string, fixes: readonly Fix[]): FixKind[] {
  let best: { mix: Fix[]; score: number[] } | undefined
  for (let bits = 0; bits < 2 ** fixes.length; bits++) {
    const mix = fixes.filter((_, index) => bits & (1 << index))
    const result = plan(withFixes(state, mix).state)
    const score = [lateFor(result, item).length, result.coverage.find((each) => each.item === item)!.short, sum(mix, (fix) => fix.cost), mix.length]
    const against = best?.score
    if (against === undefined || compare(score, against) < 0) best = { mix, score }
  }
  return best!.mix.map((fix) => fix.key)
}
function compare(left: readonly number[], right: readonly number[]): number {
  return left.map((value, index) => value - right[index]!).find((difference) => difference !== 0) ?? 0
}
