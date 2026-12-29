// What a limit would have done this month, worked out from the runs before anybody sets it.
import type { Id, Moment, Run, State, Step } from '../model'
import { minute, startOfMonth } from './time'

export const limits = ['perRun', 'minutes', 'sameStep'] as const
export type Limit = (typeof limits)[number]

/**
 * How often a run has begun each step so far, step by step: the same is what sets out to do the same, whatever
 * came of it. The limit, what it would have done and how far a run came all count by this.
 */
export function timesOf(steps: readonly Step[]): { step: Step; nth: number }[] {
  const counts = new Map<string, number>()
  return steps.filter(({ kind }) => kind !== 'message').map((step) => {
    const nth = (counts.get(step.doing) ?? 0) + 1
    counts.set(step.doing, nth)
    return { step, nth }
  })
}
/** How often the step that was begun most often was begun, by run; runs without kept steps did each once. */
function repeats(state: State): Map<Id, number> {
  const steps = new Map<Id, Step[]>()
  for (const step of state.steps) { const own = steps.get(step.run); if (own) own.push(step); else steps.set(step.run, [step]) }
  return new Map([...steps].map(([run, own]) => [run, Math.max(0, ...timesOf(own).map(({ nth }) => nth))]))
}
const measure: Record<Limit, (state: State) => (run: Run) => number> = {
  perRun: () => (run) => run.cost,
  // Until it was over or somebody had to answer; the time a person took does not count.
  minutes: () => (run) => Math.ceil(((run.before.find(({ state }) => state === 'yours' || state === 'stuck')?.from ?? run.since) - run.startedAt) / minute),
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
  const read = measure[limit](state)
  const runs = state.runs.filter((run) => run.agent === agent && run.startedAt >= startOfMonth(now)).map((run) => ({ run, value: read(run) })).sort((left, right) => right.value - left.value)
  return { stopped: value === null ? [] : runs.filter((each) => each.value > value).map(({ run }) => run), of: runs.length, most: runs[0] ?? null }
}
