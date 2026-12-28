// The tables at the first moment, the same ones on every visit.
import type { Entry, IssueRow, Tables } from '../model'
import { leads } from '../rules/people'
import { issues } from './issues'
import { cycles, gates, people, phases, projects, proposals } from './plan'
import { entries, notes, notifications } from './talk'
import { descriptions } from './texts'

/** Wall time of the company as the moment the pieces work with. */
const moment = (at: string): string => new Date(at).toISOString()

/** What every issue has behind it: moved on from a cycle, joined one, begun, handed to a reviewer, done. */
function historyOf(issue: Omit<IssueRow, 'text'>, index: number): Entry[] {
  const told = entries.filter((entry) => entry.issue === issue.id)
  const lead = leads[issue.team]
  const by = issue.assignee ?? lead
  const minute = String((index * 17) % 60).padStart(2, '0')
  const all: Omit<Entry, 'id' | 'issue'>[] = [
    ...(issue.rolled === null ? [] : [{ by: lead, at: `2027-01-29T16:${minute}:00`, change: { what: 'cycle', from: issue.rolled, to: issue.cycle } } as const]),
    ...(issue.added === null ? [] : [{ by: lead, at: `${issue.added}T11:${minute}:00`, change: { what: 'cycle', from: null, to: issue.cycle } } as const]),
    ...(issue.started === null ? [] : [{ by, at: `${issue.started}T09:${minute}:00`, change: { what: 'status', from: 'todo', to: 'doing' } } as const]),
    ...(issue.reviewer === null ? [] : [{ by, at: `2027-02-09T14:${minute}:00`, change: { what: 'review', to: issue.reviewer } } as const]),
    ...(issue.finished === null ? [] : [{ by, at: `${issue.finished}T16:${minute}:00`, change: { what: 'status', from: 'doing', to: 'done' } } as const]),
  ]
  const known = (entry: Omit<Entry, 'id' | 'issue'>): boolean => told.some(({ change }) => change?.what === entry.change?.what && (change as { to?: unknown }).to === (entry.change as { to?: unknown }).to)
  return all.filter((entry) => !known(entry)).map((entry, step) => ({ id: `${issue.id}-${step + 1}`, issue: issue.id, ...entry }))
}

export function seedTables(): Tables {
  return {
    people: people.map((person) => ({ ...person })),
    projects: projects.map((project, position) => ({ ...project, position })),
    phases: phases.map((phase) => ({ ...phase })),
    gates: gates.map((gate) => ({ ...gate, signers: gate.signers.map(({ person, at }) => ({ person, at: at === null ? null : moment(at) })) })),
    proposals: proposals.map((proposal) => ({ ...proposal, at: moment(proposal.at) })),
    cycles: cycles.map((cycle) => ({ ...cycle })),
    issues: issues.map((issue) => ({ ...issue, text: descriptions[issue.id] ?? null })),
    entries: [...issues.flatMap(historyOf), ...entries].map((entry) => ({ ...entry, at: moment(entry.at) })).sort((left, right) => left.at.localeCompare(right.at)),
    notes: notes.map((note) => ({ ...note, at: moment(note.at) })),
    notifications: notifications.map((notice) => ({ ...notice, body: null, createdAt: moment(notice.createdAt), readAt: notice.readAt === null ? null : moment(notice.readAt) })),
    conversation: [],
  }
}
