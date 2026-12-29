// What a limit would have done this month, worked out from the runs before anybody sets it.
import type { Cents, Id, Moment, Run, State, Step } from '../model'
import { minute, startOfMonth } from './time'

export const limits = ['perRun', 'minutes', 'sameStep'] as const
export type Limit = (typeof limits)[number]

/** The same step: what sets out to do the same, whatever came of it. A thought is what it came to. The rows of the trace and the limit both go by it. */
export const sameStep = ({ kind, doing, done }: Step): string => (kind === 'thought' ? done : doing)
/**
 * How often a run has begun each step so far, step by step. The limit, what it would have done and how far a run
 * came all count by this; words to the run and its thoughts about them are no work it could do too often.
 */
export function timesOf(steps: readonly Step[]): { step: Step; nth: number }[] {
  const counts = new Map<string, number>()
  return steps.filter(({ kind }) => kind !== 'message' && kind !== 'thought').map((step) => {
    const nth = (counts.get(sameStep(step)) ?? 0) + 1
    counts.set(sameStep(step), nth)
    return { step, nth }
  })
}
/** How often the step that was begun most often was begun, by run; runs without kept steps did each once. */
function repeats(state: State): Map<Id, number> {
  const steps = new Map<Id, Step[]>()
  for (const step of state.steps) { const own = steps.get(step.run); if (own) own.push(step); else steps.set(step.run, [step]) }
  return new Map([...steps].map(([run, own]) => [run, Math.max(0, ...timesOf(own).map(({ nth }) => nth))]))
}
/** The step a run has begun most often, in the words it has while it runs. */
export const repeatedIn = (state: State, run: Id): string => timesOf(state.steps.filter((step) => step.run === run)).reduce((most, each) => (each.nth > most.nth ? each : most), { step: { doing: '' }, nth: 0 }).step.doing
/** How long it has worked: until it was over, without the time in which it waited for a person or for somebody outside, or the fleet rested. */
export function workedIn({ before, state, since, startedAt, rested = 0 }: Run, now: Moment): Moment {
  if (before.length === 0) return (state === 'working' ? now : since) - startedAt - rested
  const all = [...before, { state, from: since }]
  return all.reduce((sum, each, at) => (each.state === 'working' ? sum + (all[at + 1]?.from ?? now) - each.from : sum), -rested)
}
const measure: Record<Limit, (state: State, now: Moment) => (run: Run) => number> = {
  perRun: () => (run) => run.cost,
  minutes: (_, now) => (run) => Math.ceil(workedIn(run, now) / minute),
  // Runs without kept steps did each once.
  sameStep: (state) => { const own = repeats(state); return (run) => own.get(run.id) ?? 1 },
}

export interface Effect {
  /** The runs it would have stopped, the one furthest over it first. */
  stopped: Run[]
  of: number
  /** The run that came furthest, and how far; null when nothing has run yet. */
  most: { run: Run; value: number } | null
}
export function effectOf(state: State, agent: Id, limit: Limit, value: number | null, now: Moment): Effect {
  const read = measure[limit](state, now)
  const runs = state.runs.filter((run) => run.agent === agent && run.startedAt >= startOfMonth(now)).map((run) => ({ run, value: read(run) })).sort((left, right) => right.value - left.value)
  return { stopped: value === null ? [] : runs.filter((each) => each.value > value).map(({ run }) => run), of: runs.length, most: runs[0] ?? null }
}
/** The limit of its agent that a run has gone over, or would with a step that costs `ahead`, and how far it is now. */
export function overLimit(state: State, run: Run, now: Moment, ahead: Cents): { limit: Limit; value: number; most: number } | undefined {
  const agent = state.agents.find(({ id }) => id === run.agent)!
  return limits.map((limit) => ({ limit, value: measure[limit](state, now)(run), most: agent[limit] ?? Infinity })).find(({ limit, value, most }) => value + (limit === 'perRun' ? ahead : 0) > most)
}
