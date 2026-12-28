// What a limit would have done this month, worked out from the runs before anybody sets it.
import type { Id, Moment, Run, State } from '../model'
import { minute, startOfMonth } from './time'

export const limits = ['perRun', 'minutes', 'sameStep'] as const
export type Limit = (typeof limits)[number]

/** How often the step that was done most often was done, by run; runs without kept steps did each once. */
function repeats(state: State): Map<Id, number> {
  const counts = new Map<Id, Map<string, number>>()
  for (const { run, kind, done } of state.steps) {
    if (kind === 'message') continue
    const own = counts.get(run) ?? new Map<string, number>()
    counts.set(run, own.set(done, (own.get(done) ?? 0) + 1))
  }
  return new Map([...counts].map(([run, own]) => [run, Math.max(...own.values())]))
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
