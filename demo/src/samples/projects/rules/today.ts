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
  | Asked & { kind: 'dates'; proposal: string; phase: string }

/** A comment that names somebody: "@Ines". First names are unique in the company. */
export const mentions = (text: string | undefined, person: Pick<Person, 'name'>): boolean => new RegExp(`@${person.name.split(' ')[0]}(?![\\p{L}\\d])`, 'u').test(text ?? '')

/** An entry with the name of who wrote it, where the server has looked it up. */
type Said = Entry & { byName?: string }
/** The first names somebody wrote to: "@Matteo". */
const named = (text: string): string[] => [...text.matchAll(/@(\p{L}+)/gu)].map(([, name]) => name!.toLocaleLowerCase())

/**
 * The question to this person that is still open, the oldest first. A comment of theirs answers whoever has asked
 * first, with all they have asked by then, and leaves the questions of others open. One that is written to somebody
 * else ("@Matteo, do you have the second board?") answers nobody.
 */
export function openQuestion(entries: readonly Said[], person: Person): Entry | undefined {
  let open: Said[] = []
  for (const entry of entries) {
    if (entry.text === undefined) continue
    if (entry.by !== person.id) {
      if (mentions(entry.text, person)) open.push(entry)
      continue
    }
    const [first] = open
    const to = named(entry.text)
    if (first === undefined || (to.length > 0 && !to.includes((first.byName ?? first.by).split(' ')[0]!.toLocaleLowerCase()))) continue
    open = open.filter(({ by }) => by !== first.by)
  }
  return open[0]
}

/** Why somebody waits for this person at an issue, in their own words. */
export interface Ask {
  kind: 'review' | 'report' | 'question'
  by: string
  at: string
  text?: string | undefined
  /** The entries of its history that say the same. */
  told: string[]
}
/**
 * What an issue asks of this person, the first thing first. A report asks everybody who opens it, until it is
 * answered; a review only its reviewer, a question whom it names.
 */
export function asksOf({ issue, entries, person }: { issue: Issue | IssueRow; entries: readonly Said[]; person: Person }): Ask[] {
  const asks: Ask[] = []
  const [first] = entries
  if (issue.status === 'triage' && first !== undefined) asks.push({ kind: 'report', by: first.by, at: first.at, text: first.text, told: [first.id] })
  const asked = issue.status === 'review' && issue.reviewer === person.id ? entries.filter(({ change }) => change?.what === 'review' && change.to === person.id).at(-1) : undefined
  if (asked !== undefined) {
    const by = issue.assignee ?? asked.by
    const note = entries.find((entry) => entry.text !== undefined && entry.by === by && entry.at >= asked.at)
    asks.push({ kind: 'review', by, at: asked.at, text: note?.text, told: [asked.id, ...(note ? [note.id] : [])] })
  }
  const question = openQuestion(entries, person)
  if (question !== undefined && !asks.some(({ told }) => told.includes(question.id))) asks.push({ kind: 'question', by: question.by, at: question.at, text: question.text, told: [question.id] })
  return asks
}

export function requestsFor({ person, issues, entries, proposals }: { person: Person; issues: readonly (Issue | IssueRow)[]; entries: readonly Said[]; proposals: readonly Proposal[] }): Request[] {
  const byIssue = new Map<string, Said[]>()
  for (const entry of entries) byIssue.set(entry.issue, [...(byIssue.get(entry.issue) ?? []), entry])
  const requests: Request[] = proposals.filter((proposal) => proposal.to === person.id && proposal.answer === undefined).map((proposal) => ({ id: `dates:${proposal.id}`, kind: 'dates', by: proposal.by, at: proposal.at, proposal: proposal.id, phase: proposal.phase }))
  for (const issue of issues.filter(isOpen)) {
    // Reports wait for whoever leads the team; with its answer a question in it is answered, too.
    const asks = asksOf({ issue, entries: byIssue.get(issue.id) ?? [], person }).filter(({ kind }) => kind !== 'report' || leads[issue.team] === person.id)
    for (const { kind, by, at } of asks[0]?.kind === 'report' ? asks.slice(0, 1) : asks) requests.push({ id: `${kind}:${issue.id}`, kind, by, at, issue: issue.id, title: issue.title })
  }
  return requests.sort((left, right) => left.at.localeCompare(right.at))
}
