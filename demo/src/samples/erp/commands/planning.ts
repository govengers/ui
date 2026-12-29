// The planner's commands: fixes for a shortage, new dates for customers, operations moved and released.
import { ops, type Op, type State } from '../data/model'
import { Draft } from '../rules/changes'
import { fixesFor, shift, type FixKind } from '../rules/fixes'
import { isDone, plan } from '../rules/plan'
import { Refused } from '../rules/refused'
import { notReleasable } from '../rules/hall'

/** The fixes that were ticked, in the order they are offered: all of them or none. */
export function applyFixes(state: State, { item, fixes }: { item: string; fixes: readonly FixKind[] }): Draft {
  if (fixes.length === 0) throw new Refused('noFix')
  const offered = fixesFor(state, item)
  const draft = new Draft(state)
  for (const key of new Set(fixes)) if (!offered.some((fix) => fix.key === key)) throw new Refused('fixGone', { item })
  for (const fix of offered.filter((each) => fixes.includes(each.key))) {
    const changes = fix.changes(draft.state)
    draft.add(...changes)
    const touched = changes.flatMap((change) => ('insert' in change ? [change.insert.id] : 'id' in change ? [change.id] : [change.remove]))
    const customer = draft.state.production.find((each) => each.id === fix.data['order'])?.order
    draft.note(`fix.${fix.key}`, [...touched, item, ...(customer ? [customer] : [])], { ...fix.data, item, day: fix.day, order: fix.data['order'] ?? touched.at(-1) ?? '' })
  }
  return draft
}

/** `was` says which delivery of an order is meant, where it has two; the other one keeps its day. */
export function promiseNewDates(state: State, { orders }: { orders: readonly { id: string; day: number; was?: number | undefined }[] }): Draft {
  const forecast = plan(state)
  const draft = new Draft(state)
  for (const { id, day, was } of orders) {
    const each = forecast.sales.find(({ order }) => order.id === id)
    if (each === undefined || each.order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
    const truck = was === undefined || each.trucks.length < 2 ? undefined : each.trucks.find(({ wish }) => wish === was)
    const ship = truck?.ship ?? each.ship ?? 0
    if (day < ship) throw new Refused('tooEarly', { order: id, day: ship })
    // The one before may have moved the other delivery of the same order.
    const order = draft.state.sales.find((other) => other.id === id)!
    const wishes = order.lines.map((line) => { const wish = line.promised ?? order.promised ?? day; return truck === undefined || wish === truck.wish ? day : wish })
    const alone = new Set(wishes).size === 1
    draft.add({ table: 'sales', id, set: { promised: Math.max(...wishes), lines: order.lines.map(({ promised: _, ...line }, index) => (alone ? line : { ...line, promised: wishes[index]! })) } })
    draft.note('promised', [id], { from: truck?.wish ?? order.promised ?? day, day })
  }
  return draft
}

/** An operation and those after it, each at least a day after the one before. */
export function moveOperation(state: State, { id, op, day }: { id: string; op: Op; day: number }): Draft {
  const order = state.production.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  if (isDone(order, op)) throw new Refused('done', { order: id, op })
  if (order.made[op] > 0 || order.running?.op === op) throw new Refused('started', { order: id, op })
  if (day < 1) throw new Refused('today', { op })
  if (order.day[op] === day) throw new Refused('same', { order: id, op, day })
  const before = ops[ops.indexOf(op) - 1]
  if (before !== undefined && !isDone(order, before) && day <= order.day[before]) throw new Refused('before', { order: id, op, before, until: order.day[before], day: order.day[before] + 1 })
  return new Draft(state).add(...shift(order, op, day)).note('moved', [id, ...(order.order ? [order.order] : [])], { op, from: order.day[op], day })
}

/** Orders go to the hall two days ahead, and only when their first parts are there. All of them or none. */
export function releaseProduction(state: State, { ids }: { ids: readonly string[] }): Draft {
  const draft = new Draft(state)
  for (const id of ids) {
    const order = draft.state.production.find((each) => each.id === id)
    if (order === undefined) throw new Refused('gone', { order: id })
    const no = notReleasable(state, order)
    if (no !== undefined) throw no
    draft.add({ table: 'production', id, set: { released: true } }).note('released', [id], {})
  }
  return draft
}
