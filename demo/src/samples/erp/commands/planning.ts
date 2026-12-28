// The planner's commands: fixes for a shortage, new dates for customers, operations moved and released.
import { ops, type Op, type State } from '../data/model'
import { Draft } from '../rules/changes'
import { fixesFor, shift, type FixKind } from '../rules/fixes'
import { coverage, isDone, plan } from '../rules/plan'
import { Refused } from '../rules/refused'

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

export function promiseNewDates(state: State, { orders }: { orders: readonly { id: string; day: number }[] }): Draft {
  const forecast = plan(state)
  const draft = new Draft(state)
  for (const { id, day } of orders) {
    const each = forecast.sales.find(({ order }) => order.id === id)
    if (each === undefined || each.order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
    if (day < (each.ship ?? 0)) throw new Refused('tooEarly', { order: id, day: each.ship ?? 0 })
    draft.add({ table: 'sales', id, set: { promised: day, lines: each.order.lines.map(({ promised: _, ...line }) => line) } })
    draft.note('promised', [id], { from: each.order.promised ?? day, day })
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

/** Orders go to the hall two days ahead, and only when their first parts are there. */
export function releaseProduction(state: State, { id }: { id: string }): Draft {
  const order = state.production.find((each) => each.id === id)
  if (order === undefined) throw new Refused('gone', { order: id })
  if (order.released) throw new Refused('released', { order: id })
  if (order.day.saw > 2) throw new Refused('tooSoon', { order: id, day: order.day.saw })
  const missing = coverage(state, 'TU-6060').demands.find((demand) => demand.order === id && demand.op === 'saw' && demand.covered > 0)
  if (missing) throw new Refused('partsMissing', { order: id, item: 'TU-6060', day: missing.covered })
  return new Draft(state).add({ table: 'production', id, set: { released: true } }).note('released', [id], {})
}
