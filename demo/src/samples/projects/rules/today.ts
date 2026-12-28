// What waits for one person: a review, a change of dates, a report to take in, a question. The one
// that waits longest stands first. It is worked out from the issues, never stored: an answer
// anywhere takes the request away here.
import type { Entry, Issue, IssueRow, Person, Proposal } from '../model'
import { isOpen } from './issues'
import { leads } from './people'

export type RequestKind = 'review' | 'dates' | 'report' | 'question'
interface Asked {
  id: string
  /** A person's id, or 'support'. */
  by: string
  at: string
}
export type Request =
  | Asked & { kind: 'review' | 'report' | 'question'; issue: string; title: string }
  | Asked & { kind: 'dates'; proposal: string; title: string }

/** A comment that names somebody: "@Ines". First names are unique in the company. */
export const mentions = (text: string | undefined, person: Pick<Person, 'name'>): boolean => new RegExp(`@${person.name.split(' ')[0]}(?![\\p{L}\\d])`, 'u').test(text ?? '')

/** The question to this person that nobody of them answered: their next comment on the issue is the answer. */
export function openQuestion(entries: readonly Entry[], person: Person): Entry | undefined {
  const said = entries.filter((entry) => entry.text !== undefined)
  const answered = said.map((entry) => entry.by).lastIndexOf(person.id)
  return said.slice(answered + 1).find((entry) => mentions(entry.text, person))
}

export function requestsFor({ person, issues, entries, proposals, titleOf }: { person: Person; issues: readonly (Issue | IssueRow)[]; entries: readonly Entry[]; proposals: readonly Proposal[]; titleOf: (proposal: Proposal) => string }): Request[] {
  const byIssue = new Map<string, Entry[]>()
  for (const entry of entries) byIssue.set(entry.issue, [...(byIssue.get(entry.issue) ?? []), entry])
  const requests: Request[] = proposals.filter((proposal) => proposal.to === person.id && proposal.answer === undefined).map((proposal) => ({ id: `dates:${proposal.id}`, kind: 'dates', by: proposal.by, at: proposal.at, proposal: proposal.id, title: titleOf(proposal) }))
  for (const issue of issues.filter(isOpen)) {
    const told = byIssue.get(issue.id) ?? []
    const { id, title } = issue
    const asked = issue.status === 'review' && issue.reviewer === person.id ? told.filter((entry) => entry.change?.what === 'review' && entry.change.to === person.id).at(-1) : undefined
    if (asked !== undefined) requests.push({ id: `review:${id}`, kind: 'review', by: issue.assignee ?? asked.by, at: asked.at, issue: id, title })
    const reported = issue.status === 'triage' && leads[issue.team] === person.id ? told[0] : undefined
    if (reported !== undefined) requests.push({ id: `report:${id}`, kind: 'report', by: reported.by, at: reported.at, issue: id, title })
    const question = openQuestion(told, person)
    if (question !== undefined && reported === undefined) requests.push({ id: `question:${id}`, kind: 'question', by: question.by, at: question.at, issue: id, title })
  }
  return requests.sort((left, right) => left.at.localeCompare(right.at))
}
