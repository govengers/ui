// What the list reads serve of each table, and what they add to a stored row: names behind ids,
// who waits for whom, age. Added when a row is read, so no two views can say different things.
import type { FieldGiven, TableDefinition } from '../../../fake/world'
import { reachable } from '../areas'
import { priorities, signs, statuses, teams, type Issue, type IssueRow, type ShownEntry, type ShownNotice, type ShownProject, type Shown, type Sign, type Tables } from '../model'
import { ageOf, daysOf, holdsUp, isOpen, isRunning, waitsFor } from '../rules/issues'
import { usualDays } from '../rules/pace'
import { told } from '../told'
import { today, type Context } from './change'

export const issueFields = {
  id: { type: 'string', search: true }, title: { type: 'string', search: true }, team: { type: 'enum', enum: teams }, project: 'string', projectName: { type: 'string', search: true },
  status: { type: 'enum', enum: statuses }, assignee: 'string', assigneeName: { type: 'string', search: true }, reviewer: 'string', estimate: 'float', priority: { type: 'enum', enum: priorities },
  cycle: 'int', week: 'string', started: 'string', finished: 'string', due: 'string', labels: 'stringArray', blocked: 'bool', age: 'int', position: 'float', weight: 'int',
  cycleState: { type: 'enum', enum: ['done', 'current', 'next'] }, signs: { type: 'stringArray', enum: signs }, reported: 'time', report: { type: 'string', search: true },
} satisfies { [Field in keyof Issue]?: FieldGiven }

function showIssue(context: Context): (row: IssueRow) => Issue {
  const { issues, people, projects, cycles, entries } = context.tables
  const reported = new Map(entries.filter(({ by }) => by === 'support').map((entry) => [entry.issue, entry]))
  const states = new Map(cycles.map(({ number, state }) => [number, state]))
  const names = new Map([...people, ...projects].map(({ id, name }) => [id, name]))
  const day = today(context)
  const usual = usualDays(issues, day)
  return (row) => {
    const open = isOpen(row)
    const waits = row.blockedBy.length === 0 || !open ? [] : waitsFor(row, issues)
    const holds = open ? holdsUp(row.id, issues) : []
    const age = ageOf(row, day)
    const has: Record<Sign, boolean> = { waits: waits.length > 0, holds: holds.length > 0, long: isRunning(row) && usual !== null && age !== null && age > usual, due: open && row.due !== null && row.due <= day }
    return {
      ...row, assigneeName: names.get(row.assignee ?? '') ?? null, projectName: names.get(row.project ?? '') ?? null,
      waitsFor: waits, holdsUp: holds, blocked: waits.length > 0, age, weight: priorities.indexOf(row.priority), cycleState: states.get(row.cycle ?? 0) ?? null, signs: signs.filter((sign) => has[sign]), reported: reported.get(row.id)?.at ?? null,
      report: (row.status === 'triage' && reported.get(row.id)?.text) || null,
    }
  }
}

function showProject(context: Context): (row: Tables['projects'][number]) => ShownProject {
  const { issues, notes, people } = context.tables
  return (row) => {
    const planned = issues.filter((issue) => issue.project === row.id && issue.cycle !== null)
    const note = notes.filter((note) => note.project === row.id).sort((left, right) => right.at.localeCompare(left.at))[0] ?? null
    return {
      // How a project stands is what its last note says; in a new workspace nobody has said anything yet.
      ...row, health: note?.health ?? 'onTrack', leadName: people.find((person) => person.id === row.lead)?.name ?? '', open: planned.filter(isOpen).length, days: daysOf(planned), done: daysOf(planned.filter((issue) => issue.status === 'done')),
      note,
    }
  }
}

const nameOf = ({ tables }: Context, id: string): string => tables.people.find((person) => person.id === id)?.name ?? ''
const showEntry = (context: Context) => (row: Tables['entries'][number]): ShownEntry => ({ ...row, byName: nameOf(context, row.by) })
const showWithProject = ({ tables }: Context) => <Row extends { project: string }>(row: Row): Row & { projectName: string } => ({ ...row, projectName: tables.projects.find(({ id }) => id === row.project)?.name ?? '' })
const showNotice = (context: Context) => (row: Tables['notifications'][number]): ShownNotice => {
  const { kind, about, cycle, by } = row
  const { issues, projects } = context.tables
  const name = nameOf(context, by)
  const named = kind === 'noted' ? { name, project: projects.find(({ id }) => id === about)?.name ?? '' } : { name, id: about, title: issues.find(({ id }) => id === about)?.title ?? '', cycle: cycle ?? '' }
  return { ...row, byName: name, title: told(`notice.${kind}`, named), body: null, route: reachable(kind === 'noted' ? `/timeline?project=${about}` : `/issues/${about}`) }
}

type Definition<Table extends keyof Tables> = TableDefinition<Tables, Shown, Table>
export const tables = {
  issues: {
    fields: issueFields, sort: ['position'], maximum: 500, show: showIssue, facets: ['team', 'project', 'assignee', 'priority', 'status', 'labels', 'signs'],
    // The text can be long: only the read of one issue carries it.
    item: (issue) => ({ ...issue, text: null }),
  } satisfies Definition<'issues'>,
  people: { fields: { name: { type: 'string', search: true }, role: { type: 'string', search: true }, team: { type: 'enum', enum: teams } }, sort: ['name'] } satisfies Definition<'people'>,
  projects: { fields: { name: { type: 'string', search: true }, goal: { type: 'string', search: true }, health: 'string', position: 'int' }, sort: ['position'], show: showProject } satisfies Definition<'projects'>,
  phases: { fields: { name: { type: 'string', search: true }, project: 'string', start: 'string' }, sort: ['start'], show: showWithProject } satisfies Definition<'phases'>,
  gates: { fields: { name: { type: 'string', search: true }, project: 'string', date: 'string' }, sort: ['date'], show: showWithProject } satisfies Definition<'gates'>,
  /** The history of one issue: `{ field: 'issue', op: 'eq', value: id }`, the oldest first. */
  entries: { fields: { issue: 'string', by: 'string', at: 'time' }, sort: ['at'], maximum: 500, show: showEntry } satisfies Definition<'entries'>,
  notes: { fields: { project: 'string', at: 'time' }, sort: ['-at'] } satisfies Definition<'notes'>,
  proposals: { fields: { phase: 'string', at: 'time' }, sort: ['at'] } satisfies Definition<'proposals'>,
  cycles: { fields: { number: 'int', state: { type: 'enum', enum: ['done', 'current', 'next'] } }, sort: ['number'] } satisfies Definition<'cycles'>,
  notifications: { fields: { createdAt: 'time', readAt: 'time' }, sort: ['-createdAt'], show: showNotice } satisfies Definition<'notifications'>,
  /** The talk with the assistant; what it would write stays here. */
  conversation: { fields: { role: { type: 'enum', enum: ['user', 'agent'] }, text: { type: 'text', search: true }, createdAt: 'time' }, sort: ['createdAt'], item: ({ gives: _, ...message }) => message } satisfies Definition<'conversation'>,
}
