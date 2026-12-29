// The planner's commands: fixes for a shortage, new dates for customers, operations moved and released.
import { ops, type Op, type State } from '../data/model'
import { Draft } from '../rules/changes'
import { fixesFor, shift, type FixKind } from '../rules/fixes'
import { isDone, plan } from '../rules/plan'
import { Refused } from '../rules/refused'
import { latestFor, notReleasable } from '../rules/hall'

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
export function promiseNewDates(state: State, { orders }: { orders: readonly { id: string; day: number; was?: number | undefined; /** The day it would have shipped when the new one was chosen. */ ships?: number | undefined }[] }): Draft {
  const forecast = plan(state)
  const draft = new Draft(state)
  for (const id of new Set(orders.map((order) => order.id))) {
    const each = forecast.sales.find(({ order }) => order.id === id)
    if (each === undefined || each.order.status !== 'confirmed') throw new Refused('notOpen', { order: id })
    const { order } = each
    const [trucks, alone] = [each.trucks.filter(({ gone }) => !gone), each.trucks.length < 2]
    const asked = orders.filter((one) => one.id === id)
    // Each date is given to the delivery it was asked for, by the day it has now: two that are moved in one go never meet on the way.
    const given = new Map(alone
      ? [[order.promised ?? 0, asked.at(-1)!.day]]
      : asked.flatMap(({ was, day }) => (was === undefined ? trucks.map(({ wish }) => [wish, day] as const) : [[was, day] as const])))
    for (const [wish, day] of given) {
      const truck = alone ? { ship: each.ship ?? 0 } : trucks.find((one) => one.wish === wish)
      if (truck === undefined) throw new Refused('offerGone', { order: id })
      // The plan has moved since: an order that is on time again, or later still, is not promised what somebody chose for another day.
      const seen = asked.find(({ was }) => was === wish || was === undefined)?.ships
      if (seen !== undefined && seen !== truck.ship) throw new Refused('offerGone', { order: id })
      if (day < truck.ship) throw new Refused('tooEarly', { order: id, day: truck.ship })
      draft.note('promised', [id], { from: wish, day })
    }
    const wishes = order.lines.map((line) => { const wish = alone ? order.promised ?? 0 : line.promised ?? order.promised ?? 0; return line.gone ? wish : given.get(wish) ?? wish })
    const together = new Set(wishes).size === 1
    draft.add({ table: 'sales', id, set: { promised: Math.max(...wishes), lines: order.lines.map(({ promised: _, ...line }, index) => (together ? line : { ...line, promised: wishes[index]! })) } })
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
  // Behind the last day of the plan nobody would see that a day is too full.
  if (day > latestFor(op)) throw new Refused('tooFar', { op, day: latestFor(op) })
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
