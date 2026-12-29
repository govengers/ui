// The morning's list: which parts run out, what hangs on them, why, and until when somebody has to act.
import { itemOf, items } from '../data/catalogue'
import type { State } from '../data/model'
import { proposalFor } from './buying'
import { lateFor } from './fixes'
import { round, sum, type Coverage, type Plan } from './plan'
import { measuredIn } from './stock'

/** By consequence: a customer waits, the hall waits, or an order has to go out in time. */
export type Group = 'late' | 'waits' | 'soon'
export interface Shortage {
  item: string; group: Group; short: number
  /** The first day it is missing, and whether it stays missing longer than that day. */
  day: number; lasts: boolean
  /** `short` is the worst of its days: on the first one less is missing. */
  grows: boolean
  /** The customer orders it makes late. */
  orders: number
  /** The production orders that cannot go on without it. */
  waits: string[]
  /** `soon`: the last day an order, or its approval, helps in time. */
  act?: { what: 'order' | 'approve'; by: number }
}

export function shortageOf(state: State, plan: Plan, item: string): Shortage | undefined {
  const cover = plan.coverage.find((each) => each.item === item)
  if (cover === undefined || cover.firstShort === null) return undefined
  const { firstShort: day, short } = cover
  const orders = lateFor(plan, item).length
  const waits = plan.production.filter((each) => each.waits.some((wait) => wait.part === item)).map(({ order }) => order.id)
  const lasts = (cover.balance[day + 1] ?? 0) < 0
  const grows = -cover.balance[day]! < short
  if (orders > 0 || waits.length > 0) return { item, group: orders > 0 ? 'late' : 'waits', short, day, lasts, grows, orders, waits }
  const asked = state.purchases.some((order) => order.status === 'approval' && order.lines.some((line) => line.item === item))
  const by = proposalFor(state, item)?.orderBy ?? Math.max(0, day - itemOf(item).lead!)
  return { item, group: 'soon', short, day, lasts, grows, orders, waits, act: { what: asked ? 'approve' : 'order', by } }
}

const order: readonly Group[] = ['late', 'waits', 'soon']
/** The worst first: by group, then by how many orders hang on it, then by the day it starts. */
export function shortages(state: State, plan: Plan): Shortage[] {
  return items.flatMap((item) => shortageOf(state, plan, item.id) ?? [])
    .sort((left, right) => order.indexOf(left.group) - order.indexOf(right.group) || right.orders - left.orders || (left.act?.by ?? left.day) - (right.act?.by ?? right.day) || itemOf(left.item).name.localeCompare(itemOf(right.item).name))
}

/** Why a part is missing, as facts; the sentences are messages (`erp.cause`). */
export type Cause =
  | { kind: 'moved'; order: string; supplier: string; quantity: number; from: number; day: number }
  | { kind: 'arrived'; order: string; quantity: number; dock: number; since: string }
  | { kind: 'inspection'; lot: string; bin: string; quantity: number; measured: number; lower: number; upper: number }
  | { kind: 'approval'; order: string; quantity: number }
  | { kind: 'tooLate'; order: string; quantity: number; day: number }
  | { kind: 'nothing' }

/** The one fact that explains it: what somebody can act on comes before what is only so. */
export function causeOf(state: State, cover: Coverage): Cause {
  const { item, firstShort } = cover
  const lines = state.purchases.flatMap((order) => order.lines.filter((line) => line.item === item).map((line) => ({ order, line })))
  const arrived = lines.find(({ order }) => order.status === 'arrived')
  if (arrived) return { kind: 'arrived', order: arrived.order.id, quantity: round(arrived.line.quantity - (arrived.line.received ?? 0)), dock: arrived.order.dock ?? 1, since: arrived.order.arrivedAt ?? '' }
  const lot = state.bins.filter((bin) => bin.item === item && bin.state === 'inspection').flatMap((bin) => { const each = measuredIn(state.inspections, bin); return each === undefined ? [] : [{ ...each, lot: each.id, bin: bin.id, quantity: bin.quantity }] })[0]
  if (lot) return { kind: 'inspection', lot: lot.lot, bin: lot.bin, quantity: lot.quantity, measured: lot.measured, lower: lot.lower, upper: lot.upper }
  const moved = lines.find(({ order, line }) => order.status === 'ordered' && line.was !== undefined && line.due > line.was)
  if (moved) return { kind: 'moved', order: moved.order.id, supplier: moved.order.supplier, quantity: moved.line.quantity, from: moved.line.was!, day: moved.line.due }
  const next = lines.filter(({ order, line }) => order.status === 'ordered' && line.due > (firstShort ?? 0)).sort((left, right) => left.line.due - right.line.due)[0]
  if (next) return { kind: 'tooLate', order: next.order.id, quantity: next.line.quantity, day: next.line.due }
  const asked = lines.find(({ order }) => order.status === 'approval')
  return asked ? { kind: 'approval', order: asked.order.id, quantity: asked.line.quantity } : { kind: 'nothing' }
}

/** Where a part is: free in the hall, over in Dockside, waiting for its release, on order. */
export function whereabouts(state: State, cover: Coverage): { hall: number; dockside: number; inspection: number; onOrder: number } {
  const bins = state.bins.filter((bin) => bin.item === cover.item)
  return {
    hall: cover.stock,
    dockside: sum(bins.filter((bin) => bin.warehouse === 'dockside' && bin.state === 'free'), (bin) => bin.quantity),
    inspection: sum(bins.filter((bin) => bin.state === 'inspection'), (bin) => bin.quantity),
    onOrder: sum(cover.supplies, (supply) => supply.quantity),
  }
}

/** What a change did to the promises: for the sentence after it. */
export interface Effect { onTime: string[]; late: string[]; covered: string[]; short: string[] }
export function effectOf(before: Plan, after: Plan): Effect {
  const late = (plan: Plan): Set<string> => new Set(plan.sales.filter((each) => each.late > 0).map((each) => each.order.id))
  const short = (plan: Plan): Set<string> => new Set(plan.coverage.filter((each) => each.short > 0).map((each) => each.item))
  const [lateBefore, lateAfter, shortBefore, shortAfter] = [late(before), late(after), short(before), short(after)]
  const only = (left: Set<string>, right: Set<string>): string[] => [...left].filter((id) => !right.has(id))
  const open = new Set(after.sales.filter((each) => each.order.status === 'confirmed').map((each) => each.order.id))
  return { onTime: only(lateBefore, lateAfter).filter((id) => open.has(id)), late: only(lateAfter, lateBefore), covered: only(shortBefore, shortAfter), short: only(shortAfter, shortBefore) }
}
