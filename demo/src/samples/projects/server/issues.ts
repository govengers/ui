// The calls about one issue or several. Each name is what `data-action` says on the button.
import { amount, count, finite, flag, listOf, nonEmpty, nullable, oneOf, optional, partial, stringList, text, type Rule } from '../../../fake/rules'
import { worldOf } from '../../../fake/world'
import { priorities, statuses, teams, type IssueRow, type Shown, type Tables } from '../model'
import { inTurn, isEstimate, ticked } from '../rules/issues'
import { asksOf } from '../rules/today'
import { changeIssue, note, type Context, type Patch } from './change'
import { refuse } from './refuse'

const { call } = worldOf<Tables, Shown>()
const day = nonEmpty
const estimate: Rule<number> = { problem: (value) => (typeof value === 'number' && isEstimate(value) ? undefined : 'must be half days from 0.5 to 20') }
/** What a form or a picker may set; the rest follows (change.ts). */
const fields = {
  title: nonEmpty, text: nullable(text), project: nullable(nonEmpty), status: oneOf(statuses), assignee: nullable(nonEmpty), estimate: nullable(estimate),
  priority: oneOf(priorities), cycle: nullable(count), week: nullable(day), labels: stringList, blockedBy: stringList, due: nullable(day), reviewer: nullable(nonEmpty),
}
type Id = { id: string }

/** The number after the last one the team has given, also to an issue that is gone: "FW-229". */
function nextId(context: Context, team: IssueRow['team']): string {
  const numbers = [...context.tables.issues.map(({ id }) => id), ...context.tables.entries.map(({ issue }) => issue)].filter((id) => id.startsWith(`${team}-`)).map((id) => Number(id.split('-')[1]))
  return `${team}-${Math.max(0, ...numbers) + 1}`
}
const below = (context: Context): number => Math.max(0, ...context.tables.issues.map(({ position }) => position)) + 1024

/** With its history but the line that says so; nothing waits for it any more. What a gate asks for stays. */
function remove(context: Context, id: string): void {
  context.get('issues', id)
  const gate = context.tables.gates.find(({ needs }) => needs.some(({ issue }) => issue === id))
  if (gate !== undefined) refuse('gateAsks', { issue: id, gate: gate.name })
  for (const other of context.tables.issues.filter((issue) => issue.blockedBy.includes(id))) context.update('issues', other.id, { blockedBy: other.blockedBy.filter((each) => each !== id) })
  for (const entry of context.tables.entries.filter((each) => each.issue === id)) context.remove('entries', entry.id)
  context.remove('issues', id)
  note(context, id, { change: { what: 'deleted' } }, context.user)
}

export const issueCalls = {
  /** A title is enough: without a cycle it stands in the backlog. */
  createIssue: call({
    body: { ...partial(fields), title: nonEmpty, team: oneOf(teams), position: optional(finite) },
    run(context, _, { title, team, ...given }) {
      const id = nextId(context, team)
      context.insert('issues', {
        id, title, team, project: null, status: 'backlog', assignee: null, estimate: null, priority: 'medium', cycle: null, week: null, position: below(context), labels: [], blockedBy: [],
        started: null, finished: null, due: null, added: null, left: [], rolled: [], reviewer: null, text: null,
      })
      note(context, id, { change: { what: 'created' } }, context.user)
      // What it is created with is part of its beginning, not a change of it.
      return changeIssue(context, id, given as Patch, { silent: true, answers: true })
    },
  }),
  /** `textWas` is the text that `text` was written from: where it is another one by now, nothing is changed. */
  updateIssue: call({
    upserts: 'issues', body: { ...partial(fields), textWas: optional(nullable(text)) },
    run(context, { id }: Id, { textWas, ...patch }) {
      if (textWas !== undefined && context.get('issues', id).text !== textWas) {
        const last = context.tables.entries.filter(({ issue, change }) => issue === id && (change?.what === 'text' || change?.what === 'task')).at(-1)
        refuse('textChanged', { issue: id, person: context.get('people', last?.by ?? context.user).name })
      }
      return changeIssue(context, id, patch as Patch)
    },
  }),
  /** The board: another column, another place in it. */
  moveIssue: call({ upserts: 'issues', body: { status: oneOf(statuses), position: finite }, run: (context, { id }: Id, body) => changeIssue(context, id, body) }),
  /** It waits for the other one, or no longer: one link, so that two taken away in a moment are both gone. */
  linkIssue: call({
    upserts: 'issues', body: { other: nonEmpty, remove: flag },
    run(context, { id }: Id, { other, remove }) {
      const { blockedBy } = context.get('issues', id)
      return changeIssue(context, id, { blockedBy: [...blockedBy.filter((each) => each !== other), ...(remove ? [] : [other])] })
    },
  }),
  /** The same change for several, all of them or, when one is refused, none. */
  bulkUpdateIssues: call({
    body: { ids: stringList, ...partial(fields) },
    run(context, _, { ids, ...patch }) {
      // Done together, none of them is in the way of another, in whatever order they stand in the list.
      for (const id of inTurn(ids, context.tables.issues)) changeIssue(context, id, patch as Patch)
      return { issues: ids.length }
    },
  }),
  deleteIssue: call({ removes: 'issues', run: (context, { id }: Id) => remove(context, id) }),
  bulkDeleteIssues: call({
    body: { ids: stringList },
    run(context, _, { ids }) {
      for (const id of ids) remove(context, id)
      return { issues: ids.length }
    },
  }),

  approveReview: call({
    upserts: 'issues', body: { text: optional(text) },
    run(context, { id }: Id, { text: word }) {
      if (context.get('issues', id).status !== 'review') refuse('notInReview', { issue: id })
      if (word?.trim()) note(context, id, { text: word.trim() }, context.user)
      return changeIssue(context, id, { status: 'done' })
    },
  }),
  /** Back to work, with what is missing. */
  requestChanges: call({
    upserts: 'issues', body: { text: nonEmpty },
    run(context, { id }: Id, { text: missing }) {
      if (context.get('issues', id).status !== 'review') refuse('notInReview', { issue: id })
      // What came with the request may have been a question: then this is its answer.
      const me = context.get('people', context.user)
      const asked = asksOf({ issue: context.get('issues', id), entries: context.tables.entries.filter(({ issue }) => issue === id), person: me }).find(({ kind }) => kind === 'review')
      note(context, id, { text: missing, answers: asked?.told.at(-1) }, context.user)
      return changeIssue(context, id, { status: 'doing' })
    },
  }),
  /** A report becomes work: who, how long, when; without a cycle it waits in the backlog. */
  acceptIssue: call({
    upserts: 'issues', body: { assignee: nonEmpty, estimate, cycle: nullable(count), priority: oneOf(priorities), text: optional(text) },
    run(context, { id }: Id, { text: word, ...body }) {
      if (context.get('issues', id).status !== 'triage') refuse('notInTriage', { issue: id })
      if (word?.trim()) note(context, id, { text: word.trim() }, context.user)
      note(context, id, { change: { what: 'accepted', to: body.assignee, estimate: body.estimate, cycle: body.cycle } }, context.user)
      return changeIssue(context, id, { ...body, status: body.cycle === null ? 'backlog' : 'todo' }, { silent: true, answers: true })
    },
  }),
  declineIssue: call({
    upserts: 'issues', body: { reason: nonEmpty },
    run(context, { id }: Id, { reason }) {
      if (context.get('issues', id).status !== 'triage') refuse('notInTriage', { issue: id })
      note(context, id, { text: reason }, context.user)
      return changeIssue(context, id, { status: 'cancelled' }, { answers: true })
    },
  }),
  /** With `answers` it is the answer to that question, which leaves the list of whoever was asked. */
  addComment: call({
    body: { text: nonEmpty, answers: optional(nonEmpty) },
    run(context, { id }: Id, { text: said, answers }) {
      context.get('issues', id)
      if (answers !== undefined) context.get('entries', answers)
      note(context, id, { text: said, answers }, context.user)
    },
  }),
  /** Sets a box in the text: by its place, counted from 0, and its words. Asked for twice, it is set once. */
  tickTask: call({
    upserts: 'issues', body: { index: amount, text: nonEmpty, done: flag },
    run(context, { id }: Id, { index, ...task }) {
      const before = context.get('issues', id).text ?? ''
      const after = ticked(before, index, task)
      if (after === undefined) refuse('taskGone', { task: task.text })
      if (after !== before) {
        context.update('issues', id, { text: after })
        note(context, id, { change: { what: 'task', ...task } }, context.user)
      }
      return context.shown('issues', id)
    },
  }),

  /** Workload: who does it, and in which week; null for both puts it back. */
  planIssue: call({
    upserts: 'issues', body: { person: nullable(nonEmpty), week: nullable(day) },
    // Out of the plan is back in the backlog, also for what was begun.
    run: (context, { id }: Id, { person, week }) => changeIssue(context, id, { assignee: person, week, ...(week === null ? { status: 'backlog' as const } : {}) }),
  }),
  applyPlan: call({
    body: { moves: listOf({ issue: nonEmpty, person: nonEmpty, week: day }) },
    run(context, _, { moves }) {
      for (const { issue, person, week } of moves) changeIssue(context, issue, { assignee: person, week })
      return { issues: moves.length }
    },
  }),
}
