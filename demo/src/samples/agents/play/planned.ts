// Planned runs. Every schedule has one cue in line, its next run; when that has begun, or was missed, the one
// after it takes its place. Whoever changes a schedule puts its cue in line again (planNext).
import { programmes } from '../data/programmes'
import type { Cue, Id, Moment, PlanStep, Schedule, State } from '../model'
import { rightTo } from '../rules/rights'
import { endStep, finish, hear, log, nextStep, planTo, turn } from '../rules/runs'
import { nextRun } from '../rules/schedule'
import { add, drop, get, nextId, set } from '../rules/tables'
import { minute, second } from '../rules/time'
import { mayNot } from './guard'
import { plan } from './plan'

/** What somebody starts by hand is over while they look; one that the clock starts takes as long as it does. */
const byHandTakes = 40 * second

/** The next run of a schedule after a moment, in the place of the one that stood in line. */
export function planNext(state: State, id: Id, after: Moment): State {
  const free = drop(state, 'cues', (cue) => cue.kind === 'planned' && cue.given['schedule'] === id)
  const next = nextRun(get(free, 'schedules', id), after)
  return next === undefined ? free : plan(free, next.at, 'planned', null, { schedule: id })
}

/** A run of a schedule begins: by the clock, or by hand when there is a `by`. */
export function begin(state: State, { id: schedule, agent: id }: Schedule, at: Moment, by: Id | null): { state: State; run: Id } {
  const agent = get(state, 'agents', id)
  const run = nextId(state, 'runs', 'R-')
  const { title, stages: [first, ...rest] } = programmes[schedule]!({ state, at, byHand: by !== null })
  const steps = [first!, ...rest].map(({ text }, index): PlanStep => ({ id: `${run}/${index + 1}`, text, state: index === 0 ? 'doing' : 'open' }))
  const added = add(state, 'runs', { id: run, agent: id, version: agent.live, title, state: 'working', line: first!.doing, progress: null, from: by === null ? 'schedule' : 'person', by, startedAt: at, since: at, before: [], cost: 0, results: 0, plan: steps, files: [], told: null, continues: null })
  const begun = nextStep(added, run, { at, seconds: null, cents: first!.cents, doing: first!.doing, done: first!.done })
  return { state: plan(begun, at + first!.share * takes(state, schedule, by), 'stage', run, { schedule }), run }
}
/** What a step costs that a person has added to a plan. */
const addedStep = 4
const takes = (state: State, schedule: Id, by: Id | null): number => (by === null ? get(state, 'schedules', schedule).minutes * minute : byHandTakes)

/** The moment of a planned run has come. While its agent or the fleet is paused it falls out. */
export function planned(state: State, { at, given }: Cue): State {
  const id = String(given['schedule'])
  const schedule = get(state, 'schedules', id)
  const onward = planNext(state, id, at)
  const [fleet] = state.fleet
  const paused = fleet!.paused ?? get(state, 'agents', schedule.agent).paused
  if (paused === null) return begin(onward, schedule, at, null).state
  return log(onward, { at, by: schedule.agent, agent: schedule.agent, run: null, text: `Left out, it was paused: ${schedule.title}` })
}

/** The next stage of a planned run. Its plan may have been changed since: what was taken out is passed over, what was added is done. */
export function stage(state: State, { at, run: id, given }: Cue): State {
  const schedule = String(given['schedule'])
  const run = get(state, 'runs', id!)
  const { startedAt, by, plan: before } = run
  const { stages, line, results } = programmes[schedule]!({ state, at: startedAt, byHand: by !== null })
  /** What somebody has put in is done in its own words, whatever it is called. */
  const of = (step: PlanStep | undefined) => (step?.byYou ? undefined : stages.find((each) => each.text === step?.text))
  const heard = hear(endStep(state, id!, at, { back: of(before.find((step) => step.state === 'doing'))?.back ?? '' }), id!, at)
  // What it may never do is left out, whatever its programme says.
  const steps = get(heard, 'runs', id!).plan.map((step) => (step.state === 'open' && rightTo(state, run, of(step)?.needs)?.mode === 'never' ? { ...step, state: 'dropped' as const } : step))
  const known = set(heard, 'runs', id!, { plan: steps })
  const next = steps.find((step) => step.state === 'open')
  if (next === undefined) {
    // Its sentence is about all of it.
    const left = steps.filter((step) => step.state === 'dropped').map(({ text }) => `"${text}"`)
    return left.length === 0 ? finish(known, id!, line, at, results) : finish(known, id!, `Done without ${left.join(' and ')}`, at)
  }
  const { doing, done, cents, share, needs, amounts } = of(next) ?? { doing: next.text, done: next.text, cents: addedStep, share: 0.2 }
  // It comes back to this step with the answer.
  const asks = mayNot(known, id!, at, { step: next, cents, needs, amounts })
  if (asks !== undefined) return plan(asks, at, 'stage', id, given)
  const working = nextStep(planTo(known, id!, next.id), id!, { at, seconds: null, cents, doing, done })
  return plan(turn(working, id!, 'working', doing, at), at + share * takes(state, schedule, by), 'stage', id, given)
}
