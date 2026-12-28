// How long issues take, and what is open for longer than that right now: the figures of Flow.
import type { Cycle, Issue, Team } from '../model'
import { isRunning } from './issues'

export interface FlowReport {
  /** Finished issues it looks back on. */
  finished: number
  /** By working days from start to end, 1 up to the longest without a gap. */
  spread: { days: number; finished: string[]; running: string[] }[]
  /** Half of the issues, and 85 of 100, are done within so many days; null while there are too few to say so. */
  half: number | null
  most: number | null
  /** Open and older than 85 of 100, the oldest first. */
  late: Issue[]
  cycles: { number: number; done: number; left: number }[]
  /** Days finished per closed cycle, on average. */
  average: number | null
}

/** Fewer say nothing. */
export const enough = 10

const within = (ages: readonly number[], share: number): number | null => (ages.length < enough ? null : ages[Math.ceil(share * ages.length) - 1] ?? null)

export function reportFlow(issues: readonly Issue[], cycles: readonly Pick<Cycle, 'state' | 'number'>[], sums: (cycle: number) => { scope: number; done: number }, team: Team | null = null): FlowReport {
  const mine = issues.filter((issue) => team === null || issue.team === team)
  const done = mine.filter((issue) => issue.status === 'done' && issue.age !== null)
  const running = mine.filter((issue) => isRunning(issue) && issue.age !== null)
  const ages = done.map((issue) => issue.age!).sort((left, right) => left - right)
  const most = within(ages, 0.85)
  const longest = Math.max(0, ...done.map((issue) => issue.age!), ...running.map((issue) => issue.age!))
  const closed = cycles.filter((cycle) => cycle.state === 'done')
  const idsAt = (list: readonly Issue[], days: number): string[] => list.filter((issue) => issue.age === days).map(({ id }) => id)
  return {
    finished: done.length,
    spread: Array.from({ length: longest }, (_, index) => ({ days: index + 1, finished: idsAt(done, index + 1), running: idsAt(running, index + 1) })),
    half: within(ages, 0.5),
    most,
    late: most === null ? [] : running.filter((issue) => issue.age! > most).sort((left, right) => right.age! - left.age!),
    cycles: cycles.filter((cycle) => cycle.state !== 'next').map(({ number }) => ({ number, done: sums(number).done, left: sums(number).scope - sums(number).done })),
    average: closed.length === 0 ? null : Math.round(closed.reduce((sum, { number }) => sum + sums(number).done, 0) / closed.length),
  }
}
