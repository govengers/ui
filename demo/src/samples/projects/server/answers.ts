// What the assistant answers, worked out from the tables as they are at that moment: no sentence of it holds a
// figure of its own. Each answer says what was looked at (steps), and one asks before it writes (gives).
import type { DrivePlan } from '../../../../../ui/agent/types'
import type { AgentStep } from '../../../../../ui/blocks/AgentDock/steps'
import { fridayOf, mondayOf, type Day } from '../days'
import type { Issue } from '../model'
import { daysOf, isOpen } from '../rules/issues'
import { oversIn, suggest, workload } from '../rules/load'
import { told, toldDate, toldDay, toldDays, toldList, toldSpan } from '../told'
import { today, type Context } from './change'

type Step = Pick<AgentStep, 'label' | 'doing' | 'detail'>
export interface Reply { text: string; steps: Step[]; plan?: DrivePlan; /** An issue it would hand to somebody else, once it is told to. */ gives?: { issue: string; person: string; week: Day } }

const say = (key: string, named: Record<string, string | number> = {}, count = 1): string => told(`agent.${key}`, named, count)
const step = (key: string, named: Record<string, string> = {}, detail?: string): Step => ({ label: say(`did.${key}`, named), doing: say(`did.${key}Now`, named), ...(detail === undefined ? {} : { detail }) })
const link = (id: string): string => `[${id}](/issues/${id})`

/** Which question it is, in either language. */
export function replyTo(question: string, context: Context): Reply {
  const id = /\b(?:FW|HW|APP)-\d+\b/i.exec(question)?.[0].toUpperCase()
  if (id !== undefined) return issueReply(context, id)
  if (/pre-?scan|\bmove\b|verschieb/i.test(question)) return moveReply(context)
  if (/freeze|radio/i.test(question)) return freezeReply(context)
  if (/\broom\b|\bfree\b|\bplatz\b|\bfrei\b|too much|zu viel/i.test(question)) return roomReply(context)
  return { text: say('can', { freeze: say('ask.freeze'), room: say('ask.room') }), steps: [] }
}

const person = (context: Context, id: string | null): string => context.tables.people.find((each) => each.id === id)?.name ?? ''
const first = (context: Context, id: string | null): string => person(context, id).split(' ')[0]!

/** Where it stands: "in progress for 10 days, waits for HW-88 (Matteo, due today)". */
function standing(context: Context, issue: Issue): string {
  const at = issue.status === 'doing' ? say('doing', { days: toldDays(issue.age ?? 0, true) }) : issue.status === 'review' ? say('review', { name: first(context, issue.reviewer) }) : issue.status === 'todo' ? say('todo') : told(`marks.${issue.status}`)
  const waits = issue.waitsFor.map((other) => {
    const { assignee, due } = context.get('issues', other)
    return due === null ? say('waitsPlain', { other: link(other) }) : say('waits', { other: link(other), name: first(context, assignee), day: toldDay(due, context.now()) })
  })
  return [at, ...waits].join(', ')
}

const loadOf = (context: Context) => workload({ issues: context.rows('issues'), people: context.tables.people, weeks: [{ week: mondayOf(today(context)), cycle: null }] })

function freezeReply(context: Context): Reply {
  const phase = context.get('phases', 'fw-radio')
  const issues = context.rows('issues').filter((issue) => issue.project === phase.project && issue.labels.includes('radio') && issue.cycleState === 'current' && isOpen(issue))
  const day = toldDay(phase.end, context.now(), true)
  const steps = [step('phase', { phase: phase.name }, toldDate(phase.end)), step('issues', {}, say('did.open', { n: issues.length }, issues.length))]
  if (issues.length === 0) return { steps, text: say('freezeNone', { phase: phase.name, day }) }
  // What others wait for comes first.
  const lines = [...issues].sort((left, right) => right.holdsUp.length - left.holdsUp.length).map((issue) => `- ${link(issue.id)} ${issue.title}: ${standing(context, issue)}`)
  const { rows } = loadOf(context)
  // Whose work it is, each with the own week, the one with the most of it first.
  const shares = rows.flatMap(({ person, cells: [week] }) => { const own = issues.filter(({ assignee }) => assignee === person.id); return own.length === 0 ? [] : [{ id: person.id, name: first(context, person.id), days: daysOf(own), week: week! }] }).sort((left, right) => right.days - left.days)
  const open = issues.filter(({ assignee }) => assignee === null)
  const gift = suggest(context.tables.issues.map((row) => context.shown('issues', row.id)), context.tables.people, [mondayOf(today(context))]).find((move) => { const { assignee } = context.get('issues', move.issue); return move.person !== assignee && shares.some(({ id }) => id === assignee) })
  const work = [
    ...shares.map(({ name, days, week }, index) => say(index === 0 ? 'work' : 'workMore', { days: toldDays(days), name, planned: toldDays(week.days, true), free: week.free })),
    ...(open.length === 0 ? [] : [say('workOpen', { days: toldDays(daysOf(open)) })]),
    ...(gift ? [say('give', { id: link(gift.issue), name: first(context, gift.person) })] : open.length === 0 && shares.every(({ week }) => week.days <= week.free) ? [say('fits')] : []),
  ]
  return {
    steps: [...steps, ...shares.map(({ name, week }) => step('week', { name }, say('did.of', { days: week.days, free: toldDays(week.free, true) })))],
    text: [say('freeze', { phase: phase.name, day, n: issues.length }, issues.length), lines.join('\n'), work.join(' ')].join('\n\n'),
    ...(gift ? { gives: gift } : {}),
  }
}

function moveReply(context: Context): Reply {
  const { id, name, start, end } = context.get('phases', 'ce-scan')
  return {
    steps: [step('plan', {}, toldSpan(start, end))],
    text: say('move', { phase: name, span: toldSpan(start, end) }),
    plan: {
      goal: say('moveGoal', { phase: name }),
      steps: [
        { kind: 'navigate', path: `/timeline?phase=${id}` },
        { kind: 'click', target: { action: 'later' }, say: say('later') },
        { kind: 'spotlight', target: { selector: '[data-page="timeline"] :is(.headline, .margin)' }, say: say('follows') },
        // It is done when it is saved: the cursor asks at the button, and what is pressed there is the answer.
        { kind: 'click', target: { action: 'movePhase' }, say: say('save') },
      ],
    },
  }
}

function roomReply(context: Context): Reply {
  const load = loadOf(context)
  const free = load.rows.flatMap(({ person: { id, name }, cells: [cell] }) => (cell!.free > cell!.days ? [{ id, name, left: cell!.free - cell!.days, of: cell!.free }] : [])).sort((left, right) => right.left - left.left)
  const over = oversIn(load)[0]!.map((each) => each.person.name.split(' ')[0]!)
  const lines = free.map(({ name, left, of }) => `- ${say('roomLine', { name, days: left, free: toldDays(of, true) })}`)
  return {
    steps: [step('load')],
    text: [free.length === 0 ? say('roomNone') : `${say('room', { n: free.length }, free.length)}\n\n${lines.join('\n')}`, `${over.length > 0 ? `${say('over', { names: toldList(over) }, over.length)} ` : ''}[${say('toLoad')}](/workload)`].join('\n\n'),
  }
}

function issueReply(context: Context, id: string): Reply {
  if (!context.tables.issues.some((issue) => issue.id === id)) return { text: say('unknown', { id }), steps: [step('issue', { id })] }
  const issue = context.shown('issues', id)
  return { steps: [step('issue', { id })], text: `${link(id)} ${say('issue', { title: issue.title, status: standing(context, issue), name: issue.assigneeName ?? say('nobody'), days: issue.estimate === null ? told('noEstimate') : toldDays(issue.estimate) })}` }
}

/** The write as the person is asked for it, with the exact values. */
export const writeOf = (context: Context, { issue, person: to, week }: NonNullable<Reply['gives']>) => ({
  title: say('assign', { id: issue, name: person(context, to) }),
  details: [
    { label: say('person'), value: person(context, to) },
    { label: say('week'), value: say('thisWeek', { span: toldSpan(week, fridayOf(week)) }) },
    { label: say('days'), value: toldDays(context.get('issues', issue).estimate ?? 0) },
  ],
})
export const changedSince = (issue: string): string => say('gone', { id: issue })
