// The one way an issue changes. Every call goes through here, so the rules hold wherever a change
// comes from: started and finished follow the status, week and cycle follow each other, a person
// takes only issues of the own team, nothing is done while it waits, and every change is an event.
import type { Context as ContextOf } from '../../../fake/world'
import { dayOf, mondayOf, type Day } from '../days'
import type { Change, Issue, IssueRow, Shown, Status, Tables } from '../model'
import { weeksOf } from '../rules/cycle'
import { decided, holdsUp, isOpen, waitsFor, waitsThrough } from '../rules/issues'
import { reviewerFor } from '../rules/people'
import { refuse } from './refuse'

export type Context = ContextOf<Tables, Shown>
export type Patch = Partial<Pick<IssueRow, 'title' | 'text' | 'project' | 'status' | 'assignee' | 'estimate' | 'priority' | 'cycle' | 'week' | 'labels' | 'blockedBy' | 'due' | 'reviewer' | 'position'>>
export const today = (context: Context): Day => dayOf(context.clock.now())

export function note(context: Context, issue: string, about: { text: string; answers?: string | undefined } | { change: Change }, by: string): void {
  context.insert('entries', { id: context.id(), issue, by, at: context.now(), ...about })
}

/** Changes an issue as `by` asks for, or refuses; what follows from it is changed along. `silent` for a caller that notes one event of its own, `answers` for one that takes a report in or turns it down. */
export function changeIssue(context: Context, id: string, patch: Patch, { by = context.user, silent = false, answers = false }: { by?: string; silent?: boolean; answers?: boolean } = {}): Issue {
  const before = context.get('issues', id)
  const after: IssueRow = { ...before, ...patch }
  if (patch.status === 'triage' && before.status !== 'triage' && !answers) refuse('notReported', { issue: id })
  if (before.status === 'triage' && !answers && decided.some((field) => patch[field] !== undefined && patch[field] !== before[field])) refuse('notAccepted', { issue: id })
  allowed(context, before, after)
  place(context, before, after, patch)
  if (after.status !== before.status) step(context, before, after, by)
  // Whoever takes it over does not look at their own work.
  if (after.status === 'review' && after.reviewer !== null && after.reviewer === after.assignee) after.reviewer = reviewerFor({ ...after, by }, context.tables.people, today(context))
  const changed = Object.fromEntries(Object.entries(after).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(before[field as keyof IssueRow])))
  if (Object.keys(changed).length > 0) context.update('issues', id, changed)
  if (!silent) for (const change of eventsOf(before, after, patch)) note(context, id, { change }, by)
  if (after.status === 'done' && before.status !== 'done') for (const other of holdsUp(id, context.tables.issues)) note(context, other, { change: { what: 'released', issue: id } }, by)
  return context.shown('issues', id)
}

function allowed(context: Context, before: IssueRow, after: IssueRow): void {
  if (after.assignee !== null && after.assignee !== before.assignee) {
    const person = context.get('people', after.assignee)
    if (person.team !== after.team) refuse('otherTeam', { person: person.name, team: after.team })
  }
  if (after.project !== null && after.project !== before.project) context.get('projects', after.project)
  for (const other of after.blockedBy.filter((each) => !before.blockedBy.includes(each))) {
    context.get('issues', other)
    if (other === after.id || waitsThrough(other, after.id, context.tables.issues)) refuse('circle', { issue: after.id, other })
  }
}

const planned: readonly Status[] = ['todo', 'doing', 'review']

/** Status, cycle and week agree: what is begun is in the running cycle, what is in none is in the backlog. */
function place(context: Context, before: IssueRow, after: IssueRow, patch: Patch): void {
  const { cycles } = context.tables
  const now = today(context)
  if (patch.status === 'backlog' || patch.status === 'cancelled') Object.assign(after, { cycle: null, week: null })
  else if (patch.status !== undefined && after.cycle === null) after.cycle = cycles.find((cycle) => cycle.state === 'current')?.number ?? null
  else if (patch.week !== undefined && patch.cycle === undefined) after.cycle = patch.week === null ? null : cycles.find((cycle) => weeksOf(cycle).includes(patch.week!))?.number ?? null
  // Opened again it is work of now: the cycle it was done in is over, and keeps it as one that moved on.
  if (patch.status !== undefined && patch.cycle === undefined && isOpen(after) && !isOpen(before) && cycles.some((cycle) => cycle.number === before.cycle && cycle.state === 'done')) {
    after.cycle = cycles.find((cycle) => cycle.state === 'current')?.number ?? null
    after.rolled = [...before.rolled, { cycle: before.cycle!, added: before.added, days: before.estimate ?? 0, to: after.cycle }]
  }
  if (after.cycle === before.cycle) return
  // It was done there, and there it counts.
  if (after.status === 'done' && before.status === 'done') refuse('finished', { issue: before.id })
  const joins = cycles.find((cycle) => cycle.number === after.cycle)
  if (joins?.state === 'done') refuse('cycleClosed', { cycle: String(joins.number) })
  if (patch.week === undefined) after.week = joins === undefined ? null : weeksOf(joins).find((week) => week >= mondayOf(now)) ?? null
  // Also what was begun: without a cycle it would be on no board and in no backlog.
  if (patch.status === undefined && after.cycle === null && planned.includes(before.status)) after.status = 'backlog'
  if (patch.status === undefined && after.cycle !== null && before.status === 'backlog') after.status = 'todo'
  // The days that are over keep what was in the cycle then.
  if (cycles.some((cycle) => cycle.number === before.cycle && cycle.state === 'current' && now > cycle.start)) after.left = [...before.left, { cycle: before.cycle!, added: before.added, at: now, days: before.estimate ?? 0 }]
  after.added = joins?.state === 'current' && now > joins.start ? now : null
}

/** What a step to another status brings along. */
function step(context: Context, before: IssueRow, after: IssueRow, by: string): void {
  const now = today(context)
  const begun: readonly Status[] = ['doing', 'review', 'done']
  after.started = begun.includes(after.status) ? before.started ?? now : null
  after.finished = after.status === 'done' ? now : null
  if (after.status === 'review') after.reviewer ??= reviewerFor({ ...after, by }, context.tables.people, now)
  if (after.status !== 'done') return
  const others = waitsFor(after, context.tables.issues)
  if (others.length > 0) refuse('waits', { issue: after.id, others: others.join(', ') })
}

function eventsOf(before: IssueRow, after: IssueRow, patch: Patch): Change[] {
  const events: Change[] = []
  // A status that only follows from the cycle says nothing of its own.
  if (patch.status !== undefined && after.status !== before.status) events.push(after.status === 'review' ? { what: 'review', to: after.reviewer! } : { what: 'status', from: before.status, to: after.status })
  // Whoever is to look at it now has not been asked yet: the event is what they find on their Today.
  else if (after.status === 'review' && after.reviewer !== null && after.reviewer !== before.reviewer) events.push({ what: 'review', to: after.reviewer })
  if (after.assignee !== before.assignee) events.push({ what: 'assignee', from: before.assignee, to: after.assignee })
  if (after.estimate !== before.estimate) events.push({ what: 'estimate', from: before.estimate, to: after.estimate })
  if (after.priority !== before.priority) events.push({ what: 'priority', from: before.priority, to: after.priority })
  if (after.cycle !== before.cycle) events.push({ what: 'cycle', from: before.cycle, to: after.cycle })
  else if (after.week !== before.week) events.push({ what: 'week', from: before.week, to: after.week })
  if (after.project !== before.project) events.push({ what: 'project', from: before.project, to: after.project })
  if (after.due !== before.due) events.push({ what: 'due', from: before.due, to: after.due })
  if (after.title !== before.title) events.push({ what: 'title', from: before.title, to: after.title })
  if (after.text !== before.text && patch.text !== undefined) events.push({ what: 'text' })
  if (after.labels.join() !== before.labels.join()) events.push({ what: 'labels' })
  for (const issue of after.blockedBy.filter((each) => !before.blockedBy.includes(each))) events.push({ what: 'waits', issue })
  for (const issue of before.blockedBy.filter((each) => !after.blockedBy.includes(each))) events.push({ what: 'unlinked', issue })
  return events
}
