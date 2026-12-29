// What waits for one person: a review, a change of dates, a report to take in, a question. The one
// that waits longest stands first. It is worked out from the issues, never stored: an answer
// anywhere takes the request away here.
import type { Entry, Issue, IssueRow, Person, Phase, Proposal } from '../model'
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

/** Whether a word is for this colleague: "@Matteo, do you have the second board?" is no answer to Tomasz. */
export function isFor(name: string, text: string): boolean {
  const to = /^\s*@(\p{L}+)/u.exec(text)?.[1]
  return to === undefined || to === name
}

/**
 * The question to this person that is still open, the oldest first. Only what was sent as its answer answers it, with
 * all the same colleague had asked before; any other word of theirs leaves it open.
 */
export function openQuestion(entries: readonly Entry[], person: Person): Entry | undefined {
  const asked = entries.filter(({ by, text }) => by !== person.id && mentions(text, person))
  const answered = new Set(entries.filter(({ by }) => by === person.id).map(({ answers }) => answers))
  return asked.find(({ by }, at) => !asked.slice(at).some((later) => later.by === by && answered.has(later.id)))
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
export function asksOf({ issue, entries, person }: { issue: Issue | IssueRow; entries: readonly Entry[]; person: Person }): Ask[] {
  const asks: Ask[] = []
  const [first] = entries
  if (issue.status === 'triage' && first !== undefined) asks.push({ kind: 'report', by: first.by, at: first.at, text: first.text, told: [first.id] })
  const asked = issue.status === 'review' && issue.reviewer === person.id ? entries.filter(({ change }) => change?.what === 'review' && change.to === person.id).at(-1) : undefined
  if (asked !== undefined) {
    // Whoever hands it over asks; what somebody took on themselves is asked by whoever works on it.
    const by = asked.by === person.id ? issue.assignee ?? asked.by : asked.by
    const note = entries.find((entry) => entry.text !== undefined && entry.by === by && entry.at >= asked.at)
    asks.push({ kind: 'review', by, at: asked.at, text: note?.text, told: [asked.id, ...(note ? [note.id] : [])] })
  }
  const question = openQuestion(entries, person)
  if (question !== undefined && !asks.some(({ told }) => told.includes(question.id))) asks.push({ kind: 'question', by: question.by, at: question.at, text: question.text, told: [question.id] })
  return asks
}

/** Other dates somebody still waits for: nobody has answered, and the phase does not stand on them by now, moved there on the timeline. */
export const stillAsked = (proposals: readonly Proposal[], phases: readonly Phase[]): Proposal[] =>
  proposals.filter(({ answer, phase, start, end }) => answer === undefined && !phases.some((each) => each.id === phase && each.start === start && each.end === end))

export function requestsFor({ person, issues, entries, proposals, phases }: { person: Person; issues: readonly (Issue | IssueRow)[]; entries: readonly Entry[]; proposals: readonly Proposal[]; phases: readonly Phase[] }): Request[] {
  const byIssue = new Map<string, Entry[]>()
  for (const entry of entries) byIssue.set(entry.issue, [...(byIssue.get(entry.issue) ?? []), entry])
  const requests: Request[] = stillAsked(proposals, phases).filter(({ to }) => to === person.id).map((proposal) => ({ id: `dates:${proposal.id}`, kind: 'dates', by: proposal.by, at: proposal.at, proposal: proposal.id, phase: proposal.phase }))
  for (const issue of issues.filter(isOpen)) {
    // Reports wait for whoever leads the team; with its answer a question in it is answered, too.
    const asks = asksOf({ issue, entries: byIssue.get(issue.id) ?? [], person }).filter(({ kind }) => kind !== 'report' || leads[issue.team] === person.id)
    for (const { kind, by, at } of asks[0]?.kind === 'report' ? asks.slice(0, 1) : asks) requests.push({ id: `${kind}:${issue.id}`, kind, by, at, issue: issue.id, title: issue.title })
  }
  return requests.sort((left, right) => left.at.localeCompare(right.at))
}
