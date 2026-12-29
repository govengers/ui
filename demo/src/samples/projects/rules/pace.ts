// How long issues take, and what is open for longer than that right now: the figures of Flow.
import type { Day } from '../days'
import type { Cycle, Issue, IssueRow, Team } from '../model'
import { ageOf, isRunning } from './issues'

export interface FlowReport {
  /** Finished issues it looks back on. */
  finished: number
  /** The first day of the oldest cycle they are from; null without any. */
  since: Day | null
  /** By working days from start to end, 1 up to the longest without a gap; the last finished first. `more`: that many days and all above. */
  spread: { days: number; more: boolean; finished: Issue[]; running: Issue[] }[]
  /** Half of the issues, and 85 of 100, are done within so many days; null while there are too few to say so. */
  half: number | null
  most: number | null
  /** So many really were done within `most` days: the figure somebody can count in the bars. */
  within: number
  /** Open and older than 85 of 100, the oldest first; all that is open while there are too few to say so. */
  late: Issue[]
  /** Of all teams: the cycles that were begun. `issues`: 0 where only the sums are known. */
  cycles: { number: number; issues: number; done: number; left: number }[]
  /** Days finished per closed cycle, on average of the last three. */
  average: number | null
}

/** So many days have a bar each. What took longer shares one behind them: a single issue of 45 days would press all others thin. */
const single = 15
/** Fewer say nothing. */
export const enough = 10

const within = (ages: readonly number[], share: number): number | null => (ages.length < enough ? null : ages[Math.ceil(share * ages.length) - 1] ?? null)

/** Within how many working days 85 of 100 finished issues were done; null while there are too few to say so. */
export const usualDays = (issues: readonly IssueRow[], today: Day): number | null =>
  within(issues.filter((issue) => issue.status === 'done' && issue.started !== null).map((issue) => ageOf(issue, today)!).sort((left, right) => left - right), 0.85)

export function reportFlow(issues: readonly Issue[], cycles: readonly Pick<Cycle, 'state' | 'number' | 'start'>[], sums: (cycle: number) => { issues: number; scope: number; done: number }, team: Team | null = null): FlowReport {
  const mine = issues.filter((issue) => team === null || issue.team === team)
  const done = mine.filter((issue) => issue.status === 'done' && issue.age !== null)
  const running = mine.filter((issue) => isRunning(issue) && issue.age !== null)
  const ages = done.map((issue) => issue.age!).sort((left, right) => left - right)
  const most = within(ages, 0.85)
  const longest = Math.max(0, ...done.map((issue) => issue.age!), ...running.map((issue) => issue.age!))
  const closed = cycles.filter((cycle) => cycle.state === 'done').slice(-3)
  const last = Math.max(single, most ?? 0) + 1
  const of = (list: readonly Issue[], days: number): Issue[] => list.filter(({ age }) => age === days || (days === last && age! > last)).sort((left, right) => (right.finished ?? '').localeCompare(left.finished ?? ''))
  return {
    finished: done.length,
    since: cycles.find(({ number }) => done.some((issue) => issue.cycle === number))?.start ?? null,
    spread: Array.from({ length: Math.min(longest, last) }, (_, index) => ({ days: index + 1, more: index + 1 === last && longest > last, finished: of(done, index + 1), running: of(running, index + 1) })),
    half: within(ages, 0.5),
    most,
    within: ages.filter((age) => age <= (most ?? 0)).length,
    late: running.filter((issue) => most === null || issue.age! > most).sort((left, right) => right.age! - left.age!),
    cycles: cycles.filter((cycle) => cycle.state !== 'next').map(({ number }) => {
      const { issues, scope, done } = sums(number)
      return { number, issues, done, left: scope - done }
    }),
    average: closed.length === 0 ? null : Math.round(closed.reduce((sum, { number }) => sum + sums(number).done, 0) / closed.length),
  }
}
