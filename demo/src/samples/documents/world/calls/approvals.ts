// Asking, deciding, handing over, reminding, withdrawing. The rules of a route are in
// rules/approval.ts; here the document follows its route.
import { count, nonEmpty, optional, stringList, text } from '../../../../fake/rules'
import { dayOf } from '../../model/time'
import type { Decision, DocumentState, Id, Route } from '../../model/types'
import { currentStep, decide, handOver, missingFor, stepsOf, waitingFor } from '../../rules/approval'
import { settled } from '../../rules/force'
import { classOf } from '../../rules/retention'
import { nameOf, refuse } from '../refuse'
import type { Context } from '../shown'
import { aDay, call, ids, note, openRoute, routeToDecide } from './shared'

const stateOf: Partial<Record<Route['state'], DocumentState>> = { open: 'inApproval', sentBack: 'sentBack', done: 'approved' }

/**
 * The day an agreed version ends on; undefined where nothing says one. A file that nobody has read still has the day of
 * the version before in its fields: until somebody writes in what it says, nobody knows.
 */
function endOf({ get, tables }: Context, { document: id, version: number }: Route): string | null | undefined {
  const version = get('versions', `${id}/${number}`)
  const written = tables.activity.some(({ document, what, field, at }) => document === id && what === 'changed' && field === 'term' && at >= version.at)
  if (number > 1 && version.paper === null && !written) return null
  return get('documents', id).fields.find(({ key }) => key === 'term')?.value
}
function save(context: Context, route: Route): object {
  context.update('routes', route.id, route)
  const { type } = context.get('documents', route.document)
  // From now on this version counts, and with it the day it ends on.
  const agreed = route.state === 'done' && classOf(type)?.starts === 'contractEnd' ? endOf(context, route) : undefined
  context.update('documents', route.document, { state: stateOf[route.state] ?? 'draft', ...(agreed === undefined ? {} : { endsOn: agreed }) })
  return { document: route.document, waiting: waitingFor(route) }
}
/** One answer of `by`; also what a colleague does by themselves (world/index.ts). */
export function answer(context: Context, document: Id | undefined, by: Id, decision: Pick<Decision, 'answer' | 'comment'>, read?: number): object {
  const route = routeToDecide(context, document, read)
  const waiting = waitingFor(route)
  if (route.state !== 'open' || !waiting.includes(by)) refuse('notYours', { document: context.get('documents', document).title, person: waiting.map(nameOf).join(', ') })
  return save(context, decide(route, { by, at: context.now(), ...decision }))
}

const holdersOf = (route: Route): string => waitingFor(route).map(nameOf).join(', ')
const remindedToday = (context: Context, { remindedAt }: Route): boolean => remindedAt !== null && dayOf(remindedAt) === dayOf(context.clock.now())
function remind(context: Context, route: Route): void {
  context.update('routes', route.id, { remindedAt: context.now() })
  note(context, route.document, 'reminded', { to: holdersOf(route) })
}

/** The one that was on the screen: while somebody reads it, a newer one can take its place. */
const version = optional(count)

export const approvalCalls = {
  approveDocument: call({
    body: { version, comment: optional(text) },
    run: (context, { id }: { id: string }, { comment, version: read }) => answer(context, id, context.user, { answer: 'approved', ...(comment ? { comment } : {}) }, read),
  }),
  sendBackDocument: call({
    body: { version, reason: nonEmpty },
    run: (context, { id }: { id: string }, { reason, version: read }) => answer(context, id, context.user, { answer: 'sentBack', comment: reason.trim() }, read),
  }),
  /** The own step to somebody else, or a colleague's when it lies too long. */
  handOverStep: call({
    body: { version, from: optional(nonEmpty), to: nonEmpty, reason: nonEmpty },
    run(context, { id }: { id: string }, { from = context.user, to, reason, version: read }) {
      const route = routeToDecide(context, id, read)
      if (!waitingFor(route).includes(from) || route.state !== 'open') refuse('notYours', { document: context.get('documents', id).title, person: waitingFor(route).map(nameOf).join(', ') })
      context.get('people', to)
      return save(context, handOver(route, from, to, reason.trim(), context.now()))
    },
  }),
  askForApproval: call({
    body: { people: stringList, due: aDay, message: optional(text), all: optional({ problem: (value) => (typeof value === 'boolean' ? undefined : 'must be true or false') } as { problem(value: unknown): string | undefined; type?: boolean }) },
    run(context, { id }: { id: string }, { people, due, message = '', all = false }) {
      const document = context.get('documents', id)
      if (openRoute(context, id)?.state === 'open') refuse('running', { document: document.title })
      for (const person of people) context.get('people', person)
      const missing = document.type === 'invoice' ? missingFor(document.amount ?? 0, all ? [] : people) : []
      if (missing.length > 0) refuse('invoiceSteps', { people: missing.map(nameOf).join(', ') })
      const before = openRoute(context, id)
      if (before !== undefined) context.update('routes', before.id, { state: 'withdrawn', finishedAt: context.now() })
      const route = context.id()
      if (settled(document)) context.update('versions', `${id}/${document.version}`, { agreed: true })
      return { route, ...save(context, context.insert('routes', {
        id: route, document: id, version: document.version, askedBy: context.user, at: context.now(), due, message, state: 'open', since: context.now(), finishedAt: null, remindedAt: null,
        steps: all ? [{ people, rule: 'all', decisions: [] }] : stepsOf(people),
      })) }
    },
  }),
  withdrawApproval: call({
    run(context, { id }: { id: string }) {
      const route = routeToDecide(context, id)
      note(context, id, 'withdrew')
      return save(context, { ...route, state: 'withdrawn', finishedAt: context.now() })
    },
  }),
  /** Once a day for each step. */
  remindApprover: call({
    run(context, { id }: { id: string }) {
      const route = routeToDecide(context, id)
      const person = holdersOf(route)
      if (remindedToday(context, route)) refuse('reminded', { person, at: route.remindedAt! })
      remind(context, route)
      return { person, step: currentStep(route) + 1 }
    },
  }),
  /** One word to a person about all they have; what they were reminded of today is left out. */
  remindApprovers: call({
    body: { documents: ids },
    run(context, _: Record<never, string>, { documents }) {
      const routes = documents.map((id) => routeToDecide(context, id))
      const due = routes.filter((route) => !remindedToday(context, route))
      if (due.length === 0) refuse('reminded', { person: holdersOf(routes[0]!), at: routes[0]!.remindedAt! })
      for (const route of due) remind(context, route)
      return { documents: due.length }
    },
  }),
}
