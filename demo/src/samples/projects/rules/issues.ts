// What follows from the issues themselves: their sum in days, who waits for whom, how old they are.
import { countWorkdays, type Day } from '../days'
import type { IssueRow, Status } from '../model'

type Estimated = Pick<IssueRow, 'estimate'>
/** Working days in all; an issue nobody estimated yet counts nothing. */
export const daysOf = (issues: readonly Estimated[]): number => issues.reduce((sum, issue) => sum + (issue.estimate ?? 0), 0)
/** Their days and how many of them nobody has estimated: no sum says more than is known. A report is no work yet, so it is neither. */
export interface Effort { days: number; blank: number }
export const effortOf = (issues: readonly (Estimated & Pick<IssueRow, 'status'>)[]): Effort => ({ days: daysOf(issues), blank: issues.filter(({ estimate, status }) => estimate === null && status !== 'triage').length })
export const isOpen = ({ status }: Pick<IssueRow, 'status'>): boolean => status !== 'done' && status !== 'cancelled'
/** Why a field of it cannot be set, wherever somebody tries: what is done counts in the cycle it was done in, and a report gets its plan with the answer. undefined: it can. */
export function lockedBy(field: string, issue: Pick<IssueRow, 'status'>): 'finished' | 'notAccepted' | undefined {
  if (issue.status === 'triage') return decided.some((one) => one === field) ? 'notAccepted' : undefined
  return field === 'cycle' && !isOpen(issue) ? 'finished' : undefined
}
/** What accepting a report says about it. */
export const decided = ['status', 'cycle', 'week', 'assignee', 'estimate', 'priority'] as const
/** Somebody works on it, or on its review. */
export const isRunning = ({ status }: Pick<IssueRow, 'status'>): boolean => status === 'doing' || status === 'review'

/** The issues this one still waits for. */
export const waitsFor = (issue: Pick<IssueRow, 'blockedBy'>, issues: readonly IssueRow[]): string[] => issues.filter((other) => issue.blockedBy.includes(other.id) && isOpen(other)).map(({ id }) => id)
/** The open issues that wait for this one. */
export const holdsUp = (id: string, issues: readonly IssueRow[]): string[] => issues.filter((other) => isOpen(other) && other.blockedBy.includes(id)).map((other) => other.id)

/**
 * What of a cycle cannot be done in it, at whatever pace: it waits, itself or through others, for something that is not in it, or goes.
 * `open` are the open issues of the cycle, of all teams.
 */
export function stuckIn(open: readonly { id: string; waitsFor: readonly string[] }[], going: readonly string[] = []): string[] {
  let stays = open.filter(({ id }) => !going.includes(id))
  for (let before = -1; before !== stays.length;) {
    before = stays.length
    const here = new Set(stays.map(({ id }) => id))
    stays = stays.filter((issue) => issue.waitsFor.every((id) => here.has(id)))
  }
  const here = new Set([...stays.map(({ id }) => id), ...going])
  return open.filter(({ id }) => !here.has(id)).map(({ id }) => id)
}

/** Does this issue wait for the other one, itself or through others? Then the other must not wait for it. */
export function waitsThrough(id: string, other: string, issues: readonly IssueRow[]): boolean {
  const seen = new Set<string>()
  const follow = (at: string): boolean => {
    if (seen.has(at)) return false
    seen.add(at)
    return issues.find((issue) => issue.id === at)?.blockedBy.some((before) => before === other || follow(before)) ?? false
  }
  return follow(id)
}

/** The same issues, each after those it waits for, itself or through others. */
export function inTurn(ids: readonly string[], issues: readonly IssueRow[]): string[] {
  const seen = new Set<string>()
  const turn: string[] = []
  const add = (id: string): void => {
    if (seen.has(id)) return
    seen.add(id)
    for (const before of issues.find((issue) => issue.id === id)?.blockedBy ?? []) add(before)
    if (ids.includes(id)) turn.push(id)
  }
  for (const id of ids) add(id)
  return turn
}

/** Working days since it was begun: until it was done, or until today. */
export const ageOf = (issue: Pick<IssueRow, 'started' | 'finished'>, today: Day): number | null => (issue.started === null ? null : countWorkdays(issue.started, issue.finished ?? today))

/** An estimate: half days, up to a month of work. More than that is no issue any more. */
export const isEstimate = (days: number): boolean => days >= 0.5 && days <= 20 && Number.isInteger(days * 2)

/** The one step that comes next; null where a person has to decide more. */
export const nextStatus = (status: Status): Status | null => ({ triage: null, backlog: 'doing', todo: 'doing', doing: 'review', review: 'done', done: 'doing', cancelled: 'todo' } as const)[status]

/** The ticked boxes in an issue's text: "2 of 4". */
export interface Task { text: string; done: boolean }
const task = /^(\s*[-*]\s+)\[([ xX])\]\s+(.*)$/
export const tasksIn = (text: string | null): Task[] => (text ?? '').split('\n').flatMap((line) => {
  const found = task.exec(line)
  return found === null ? [] : [{ text: found[3]!, done: found[2] !== ' ' }]
})
/**
 * A text that was written from an older one, brought up to the boxes somebody has set since. undefined when more than boxes
 * has changed: then a person has to look.
 */
export function caughtUp(mine: string, from: string, now: string): string | undefined {
  const plain = (text: string): string => text.split('\n').map((line) => line.replace(task, '$1[ ] $3')).join('\n')
  if (plain(from) !== plain(now)) return undefined
  const before = tasksIn(from)
  return tasksIn(now).reduce((text, box, at) => (box.done === before[at]!.done ? text : ticked(text, at, box) ?? text), mine)
}
/**
 * The text with one of its boxes set: the one with these words at this place, or, when somebody has changed the text
 * since, the next one with them. undefined when there is none.
 */
export function ticked(text: string, index: number, wanted: Task): string | undefined {
  const tasks = tasksIn(text)
  const at = tasks[index]?.text === wanted.text ? index : tasks.findIndex((each) => each.text === wanted.text)
  let passed = -1
  return at < 0 ? undefined : text.split('\n').map((line) => (task.test(line) && ++passed === at ? line.replace(task, (_, dash: string, _box: string, rest: string) => `${dash}[${wanted.done ? 'x' : ' '}] ${rest}`) : line)).join('\n')
}
