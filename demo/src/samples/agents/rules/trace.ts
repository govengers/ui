// The measured side of a run: its steps as rows on a time axis, repeated ones under one, and what stands out.
import type { Cents, Id, Moment, Run, State, Step } from '../model'
import { stepsFor } from '../data/steps'
import { sameStep, timesOf } from './limits'
import { isOver, isWorking } from './runs'
import { get } from './tables'
import { costOf } from './tokens'

export interface TraceRow { id: Id; name: string; steps: Step[]; at: Moment; seconds: number; cents: number; failed: boolean }

/** The steps of the month's runs, of which times and sums are kept and nothing they were asked. The sample does not write out a few hundred of them: they come from the time and the cost of the run, the same ones every time. */
const usual: Record<Id, [text: string, time: number, cost: number][]> = {
  refunds: [['Found the bookings', 1, 1], ['Looked for later bookings', 5, 1], ['Worked out each amount', 3, 5], ['Paid the refunds', 6, 0], ['Wrote to the guests', 2, 2]],
  invoices: [['Read the invoices', 2, 3], ['Compared them with orders and deliveries', 14, 6], ['Released what agrees', 1, 0]],
  timetable: [['Read the forecast and the bookings', 1, 1], ['Wrote the draft', 5, 6], ['Handed it over', 1, 1]],
  site: [['Read the report', 1, 1], ['Found the cause', 4, 4], ['Changed the files', 4, 5], ['Ran all tests', 6, 0], ['Asked for a review', 1, 1]],
  night: [['Read logs and measurements', 9, 5], ['Compared the servers', 2, 2], ['Put the alerts together', 1, 2]],
  freight: [['Read the list', 1, 1], ['Checked the declarations', 6, 6], ['Reported to the quay', 1, 0]],
  handbook: [['Read the question', 1, 1], ['Searched the manuals', 5, 1], ['Answered', 2, 3]],
  reviews: [['Read the reviews', 4, 5], ['Wrote the summary', 2, 3]],
}

/** Up to when it has worked: now, unless it is over, waits, or rests with the fleet. */
export function endOf(state: State, run: Run, now: Moment): Moment {
  return isWorking(run) ? Math.min(now, state.fleet[0]!.paused?.at ?? now) : run.since
}
/** The steps of a run in their order. */
export function stepsOf(state: State, run: Run): Step[] {
  const kept = state.steps.filter((step) => step.run === run.id)
  if (kept.length > 0) return kept
  const parts = usual[run.agent] ?? []
  const time = parts.reduce((sum, [, share]) => sum + share, 0)
  const cost = parts.reduce((sum, [, , share]) => sum + share, 0)
  const seconds = (run.since - run.startedAt) / 1000
  let at = run.startedAt
  return stepsFor(run.id, get(state, 'agents', run.agent).model, parts.map(([doing, share, part]) => {
    const step = { at, doing, seconds: Math.round((seconds * share) / time), cents: (run.cost * part) / cost }
    at += step.seconds * 1000
    return step
  }))
}

export const secondsOf = (step: Step, now: Moment): number => step.seconds ?? Math.max(0, (now - step.at - (step.rested ?? 0)) / 1000)

/** One row per kind of step: what was done several times stands together. */
export function traceOf(steps: readonly Step[], now: Moment): TraceRow[] {
  const rows = new Map<string, Step[]>()
  for (const step of steps) rows.set(sameStep(step), [...(rows.get(sameStep(step)) ?? []), step])
  return [...rows.values()].map((own) => ({
    // Named by one that came to its end: another says that it was interrupted.
    id: own[0]!.id, name: (own.find((step) => step.state === 'done') ?? own.find((step) => step.state !== 'stopped') ?? own[0]!).done, steps: own, at: own[0]!.at, seconds: own.reduce((sum, step) => sum + secondsOf(step, now), 0),
    cents: own.reduce((sum, step) => sum + costOf(step) * 100, 0), failed: own.some((step) => step.state === 'failed'),
  }))
}

export type Finding = { kind: 'repeated'; row: TraceRow; times: number; cents: Cents; of: Cents } | { kind: 'failed'; step: Step; /** When the same step went through after it. */ passedAt: Moment | undefined } | { kind: 'longest'; row: TraceRow; share: number } | { kind: 'nothing' }
/** The one thing to say about a run: a step that ran more than 12 times, the last one that failed, one that took most of the time, or nothing. */
export function findingOf(run: Run, rows: readonly TraceRow[]): Finding {
  const repeated = rows.filter((row) => row.steps.length > 12).sort((left, right) => right.cents - left.cents)[0]
  if (repeated !== undefined) return { kind: 'repeated', row: repeated, times: repeated.steps.length, cents: Math.round(repeated.cents), of: run.cost }
  const steps = rows.flatMap((row) => row.steps).sort((left, right) => left.at - right.at)
  const failed = steps.filter((step) => step.state === 'failed').at(-1)
  if (failed !== undefined) {
    const again = steps.find((step) => step.at > failed.at && step.doing === failed.doing && step.state === 'done')
    return { kind: 'failed', step: failed, passedAt: again && again.at + (again.seconds ?? 0) * 1000 }
  }
  const total = rows.reduce((sum, row) => sum + row.seconds, 0)
  const longest = [...rows].sort((left, right) => right.seconds - left.seconds)[0]
  return longest !== undefined && total > 600 && longest.seconds > total * 0.5 ? { kind: 'longest', row: longest, share: longest.seconds / total } : { kind: 'nothing' }
}

/** The runs of an agent that a limit on the same step would have ended early, and what they had cost by then: it asks when it has begun the step once too often (play/guard.ts). */
export function endedBy(state: State, agent: Id, times: number): { run: Run; cents: Cents }[] {
  return state.runs.filter((run) => run.agent === agent).flatMap((run) => {
    const steps = timesOf(state.steps.filter((step) => step.run === run.id))
    const over = steps.findIndex(({ nth }) => nth > times)
    return over < 0 ? [] : [{ run, cents: Math.round(steps.slice(0, over + 1).reduce((sum, { step }) => sum + costOf(step) * 100, 0)) }]
  })
}
/** A run under a euro of which steps cost parts of a cent: rounded they would not add up to it. */
export const isFine = (state: State, run: Run): boolean => run.cost < 100 && stepsOf(state, run).some((step) => Math.abs(costOf(step) * 100 - Math.round(costOf(step) * 100)) > 0.01)
/** Half of the runs of an agent that are over cost less than this. */
export function usualCost(state: State, agent: Id): Cents | undefined {
  const costs = state.runs.filter((run) => run.agent === agent && isOver(run)).map(({ cost }) => cost).sort((left, right) => left - right)
  return costs[Math.floor(costs.length / 2)]
}
/** Whether the questions and answers of a run are there, or only its times and sums. */
export const isKept = (state: State, run: Run): boolean => state.steps.some((step) => step.run === run.id)
