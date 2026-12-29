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
/** Somebody works on it, or on its review. */
export const isRunning = ({ status }: Pick<IssueRow, 'status'>): boolean => status === 'doing' || status === 'review'

/** The issues this one still waits for. */
export const waitsFor = (issue: Pick<IssueRow, 'blockedBy'>, issues: readonly IssueRow[]): string[] => issues.filter((other) => issue.blockedBy.includes(other.id) && isOpen(other)).map(({ id }) => id)
/** The open issues that wait for this one. */
export const holdsUp = (id: string, issues: readonly IssueRow[]): string[] => issues.filter((other) => isOpen(other) && other.blockedBy.includes(id)).map((other) => other.id)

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
 * The text with one of its boxes set: the one with these words at this place, or, when somebody has changed the text
 * since, the next one with them. undefined when there is none.
 */
export function ticked(text: string, index: number, wanted: Task): string | undefined {
  const tasks = tasksIn(text)
  const at = tasks[index]?.text === wanted.text ? index : tasks.findIndex((each) => each.text === wanted.text)
  let passed = -1
  return at < 0 ? undefined : text.split('\n').map((line) => (task.test(line) && ++passed === at ? line.replace(task, (_, dash: string, _box: string, rest: string) => `${dash}[${wanted.done ? 'x' : ' '}] ${rest}`) : line)).join('\n')
}
