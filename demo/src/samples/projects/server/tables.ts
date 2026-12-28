// What the list reads serve of each table, and what they add to a stored row: names behind ids,
// who waits for whom, age. Added when a row is read, so no two views can say different things.
import type { FieldGiven, TableDefinition } from '../../../fake/world'
import { reachable } from '../areas'
import { priorities, statuses, teams, type Issue, type IssueRow, type ShownEntry, type ShownNotice, type ShownProject, type Shown, type Tables } from '../model'
import { ageOf, daysOf, holdsUp, isOpen, waitsFor } from '../rules/issues'
import { today, type Context } from './change'

export const issueFields = {
  id: { type: 'string', search: true }, title: { type: 'string', search: true }, team: { type: 'enum', enum: teams }, project: 'string', projectName: { type: 'string', search: true },
  status: { type: 'enum', enum: statuses }, assignee: 'string', assigneeName: { type: 'string', search: true }, reviewer: 'string', estimate: 'float', priority: { type: 'enum', enum: priorities },
  cycle: 'int', week: 'string', started: 'string', finished: 'string', due: 'string', labels: 'stringArray', blocked: 'bool', age: 'int', position: 'float',
} satisfies { [Field in keyof Issue]?: FieldGiven }

function showIssue(context: Context): (row: IssueRow) => Issue {
  const { issues, people, projects } = context.tables
  const names = new Map([...people, ...projects].map(({ id, name }) => [id, name]))
  const day = today(context)
  return (row) => {
    const waits = row.blockedBy.length === 0 || !isOpen(row) ? [] : waitsFor(row, issues)
    return {
      ...row, assigneeName: names.get(row.assignee ?? '') ?? null, projectName: names.get(row.project ?? '') ?? null,
      waitsFor: waits, holdsUp: isOpen(row) ? holdsUp(row.id, issues) : [], blocked: waits.length > 0, age: ageOf(row, day),
    }
  }
}

function showProject(context: Context): (row: Tables['projects'][number]) => ShownProject {
  const { issues, notes, people } = context.tables
  return (row) => {
    const planned = issues.filter((issue) => issue.project === row.id && issue.cycle !== null)
    return {
      ...row, leadName: people.find((person) => person.id === row.lead)?.name ?? '', open: planned.filter(isOpen).length, days: daysOf(planned), done: daysOf(planned.filter((issue) => issue.status === 'done')),
      note: notes.filter((note) => note.project === row.id).sort((left, right) => right.at.localeCompare(left.at))[0] ?? null,
    }
  }
}

const nameOf = ({ tables }: Context, id: string): string => tables.people.find((person) => person.id === id)?.name ?? ''
const showEntry = (context: Context) => (row: Tables['entries'][number]): ShownEntry => ({ ...row, byName: nameOf(context, row.by) })
const showNotice = (context: Context) => (row: Tables['notifications'][number]): ShownNotice => ({ ...row, byName: nameOf(context, row.by), route: reachable(row.route) })

type Definition<Table extends keyof Tables> = TableDefinition<Tables, Shown, Table>
export const tables = {
  issues: {
    fields: issueFields, sort: ['position'], maximum: 500, show: showIssue, facets: ['team', 'project', 'assignee', 'priority', 'status', 'labels'],
    // The text can be long: only the read of one issue carries it.
    item: (issue) => ({ ...issue, text: null }),
  } satisfies Definition<'issues'>,
  people: { fields: { name: { type: 'string', search: true }, role: { type: 'string', search: true }, team: { type: 'enum', enum: teams } }, sort: ['name'] } satisfies Definition<'people'>,
  projects: { fields: { name: { type: 'string', search: true }, goal: { type: 'string', search: true }, health: 'string', position: 'int' }, sort: ['position'], show: showProject } satisfies Definition<'projects'>,
  /** The history of one issue: `{ field: 'issue', op: 'eq', value: id }`, the oldest first. */
  entries: { fields: { issue: 'string', by: 'string', at: 'time' }, sort: ['at'], maximum: 500, show: showEntry } satisfies Definition<'entries'>,
  notes: { fields: { project: 'string', at: 'time' }, sort: ['-at'] } satisfies Definition<'notes'>,
  proposals: { fields: { phase: 'string', at: 'time' }, sort: ['at'] } satisfies Definition<'proposals'>,
  cycles: { fields: { number: 'int', state: { type: 'enum', enum: ['done', 'current', 'next'] } }, sort: ['number'] } satisfies Definition<'cycles'>,
  notifications: { fields: { title: { type: 'string', search: true }, createdAt: 'time', readAt: 'time' }, sort: ['-createdAt'], show: showNotice } satisfies Definition<'notifications'>,
}
