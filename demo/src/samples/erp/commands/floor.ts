// What the people at the machines say: started, so many good, so many scrap, paused.
import { bomOf, itemOf } from '../data/catalogue'
import { ops, type Op, type ProductionOrder, type State } from '../data/model'
import { Draft } from '../rules/changes'
import { coverage, currentOp, round, sum, type Coverage } from '../rules/plan'
import { Refused } from '../rules/refused'
import { placeFor, put, take } from '../rules/stock'

/** What lies in the hall and belongs to those who need it before this operation does. */
export function claimedBefore({ demands }: Pick<Coverage, 'demands'>, { id }: ProductionOrder, op: Op): number {
  return sum(demands.slice(0, Math.max(0, demands.findIndex((demand) => demand.order === id && demand.op === op))), (demand) => demand.quantity)
}

/** Pieces of an operation the parts at hand are enough for, those already made included, and the part that sets the limit. */
export function buildable(state: State, order: ProductionOrder, op: Op): { pieces: number; short?: string } {
  if (order.day[op] <= 0) return { pieces: order.quantity } // the parts of today's work are at the machine
  let result: { pieces: number; short?: string } = { pieces: order.quantity }
  for (const line of bomOf(order.item).filter((each) => each.op === op)) {
    const cover = coverage(state, line.part)
    const pieces = order.made[op] + Math.floor(round(Math.max(0, cover.stock - claimedBefore(cover, order, op)) / line.per))
    if (pieces < result.pieces) result = { pieces, short: line.part }
  }
  return result
}

function current(state: State, id: string): { order: ProductionOrder; op: Op } {
  const order = state.production.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  const op = currentOp(order)
  if (op === undefined) throw new Refused('finished', { order: id })
  return { order, op }
}

/** Begins the operation that is next, or goes on after a pause. */
export function startOperation(state: State, { id }: { id: string }, now: string): Draft {
  const { order, op } = current(state, id)
  if (order.running?.op === op && order.running.paused === undefined) throw new Refused('runs', { order: id, op })
  const { pieces, short } = buildable(state, order, op)
  if (pieces <= order.made[op]) throw new Refused('partsMissing', { order: id, item: short ?? order.item })
  const { since, rested = 0, paused } = order.running?.op === op ? order.running : { since: now }
  const pause = paused === undefined ? 0 : Date.parse(now) - Date.parse(paused.at)
  return new Draft(state).add({ table: 'production', id, set: { running: { op, since, rested: rested + pause }, released: true } }).note(paused === undefined ? 'started' : 'wentOn', [id], { op })
}

export function pauseOperation(state: State, { id, reason }: { id: string; reason: string }, now: string): Draft {
  const { order, op } = current(state, id)
  if (order.running?.op !== op) throw new Refused('notRunning', { order: id, op })
  const at = order.running.paused?.at ?? now // a reason that comes later does not move the pause
  const draft = new Draft(state).add({ table: 'production', id, set: { running: { ...order.running, paused: { at, reason } } } })
  // It pauses once; why is said after it, and may be said again.
  return order.running.paused === undefined ? draft.note('paused', [id], { op }) : draft.note('pausedFor', [id], { op, pause: reason })
}

/** Good pieces count; scrapped ones are made again, so their material leaves the racks a second time. */
export function reportPieces(state: State, { id, op: counted, good, scrap, reason }: { id: string; op?: Op | undefined; good: number; scrap: number; reason: string }, now: string): Draft {
  const { order, op } = current(state, id)
  // Counted without a connection it can come late: never onto the operation that came after.
  if (counted !== undefined && counted !== op) throw new Refused(order.made[counted] >= order.quantity ? 'done' : 'notRunning', { order: id, op: counted })
  const open = order.quantity - order.made[op]
  if (good + scrap < 1) throw new Refused('nothingCounted')
  if (good > open) throw new Refused('tooMany', { order: id, quantity: open })
  if (scrap > 0 && reason.trim() === '') throw new Refused('reasonMissing')
  const { pieces, short } = buildable(state, order, op)
  if (order.made[op] + good > pieces) throw new Refused('partsMissing', { order: id, item: short ?? order.item, quantity: pieces - order.made[op] })

  const draft = new Draft(state)
  const parts = bomOf(order.item)
  // Work done ahead of its day takes its parts now; what is planned for today has them already.
  if (order.day[op] > 0) for (const line of parts.filter((each) => each.op === op)) take(draft, line.part, round(line.per * good), claimedBefore(coverage(state, line.part), order, op))
  if (scrap > 0) for (const line of parts.filter((each) => ops.indexOf(each.op) <= ops.indexOf(op))) take(draft, line.part, round(line.per * scrap))
  const made = { ...order.made, [op]: order.made[op] + good }
  const done = made[op] === order.quantity
  draft.add({ table: 'production', id, set: { made, released: true, running: done ? undefined : order.running?.op === op ? order.running : { op, since: now } } })
  draft.note('reported', [id, ...(order.order ? [order.order] : [])], { op, good, scrap, reason })
  if (done && op === 'pack') {
    draft.note('finished', [id, ...(order.order ? [order.order] : [])], { quantity: order.quantity, item: order.item })
    if (order.order === undefined) store(draft, order)
  }
  return draft
}

/** What was made for stock goes over to Dockside, a place at a time. */
function store(draft: Draft, order: ProductionOrder): void {
  const { perBin } = itemOf(order.item)
  for (let left = order.quantity; left > 0;) {
    const own = draft.state.bins.find((bin) => bin.item === order.item && bin.warehouse === 'dockside' && bin.quantity < bin.capacity)
    const quantity = Math.min(left, own === undefined ? perBin : own.capacity - own.quantity)
    const place = own?.id ?? placeFor(draft.state.bins, order.item, quantity, 'dockside', draft.state.transfers)
    if (place === undefined) throw new Refused('noRoom', { bin: 'Dockside', quantity: 0, unit: 'pcs' })
    put(draft, place, order.item, quantity, { lot: order.id })
    left -= quantity
  }
}
