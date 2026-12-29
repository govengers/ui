// How a run changes: its state with the sentence that says it, its steps, its plan, its cost. Commands and
// the simulation both go through here, so a run always has one running step at most and costs what its steps cost.
import { stepsFor } from '../data/steps'
import type { Agent, Cents, Entry, Id, Moment, PlanStep, Run, RunState, State, Step } from '../model'
import { setupOfRun } from './rights'
import { understand } from './steer'
import { add, find, get, nextId, set } from './tables'
import { costOf, spend } from './tokens'

/** Whose turn it is. */
export const isYours = (run: Run): boolean => run.state === 'yours' || run.state === 'stuck'
export const isWorking = (run: Run): boolean => run.state === 'working' || run.state === 'waiting'
export const isOver = (run: Run): boolean => !isYours(run) && !isWorking(run)
/** It would work, but the whole fleet rests: it stands where it was. */
export const isPaused = (state: State, run: Run): boolean => isWorking(run) && state.fleet[0]!.paused !== null
/** Since when a run rests by itself, whatever the fleet does: somebody has stopped it, or it asks something and does nothing before the answer. */
export const restsSince = (run: Run | undefined): Moment | undefined => (run !== undefined && (run.state === 'stopped' || run.limit === 'asked' || run.asks !== undefined) ? run.since : undefined)
/** A run that was stopped and has something left to do; without its changes there is nothing it could go on with. */
export const canContinue = (state: State, run: Run): boolean => run.state === 'stopped' && state.cues.some((cue) => cue.run === run.id)
/** Whether it still reads what it is told and does what its plan says: until it is over for good, also while it waits for somebody or was stopped. */
export const hears = (state: State, run: Run): boolean => !isOver(run) || canContinue(state, run)
/** The runs that somebody began from this one, in their order. */
export const goesOnIn = (state: State, id: Id): Run[] => state.runs.filter((run) => run.continues === id)

/** A new state, with the sentence that says what it means. */
export function turn(state: State, id: Id, to: RunState, line: string, at: Moment, patch: Partial<Run> = {}): State {
  const run = get(state, 'runs', id)
  const moved = run.state === to ? {} : { state: to, since: at, before: [...run.before, { state: run.state, from: run.since }] }
  return set(state, 'runs', id, { line, progress: null, ...moved, ...patch })
}

export const lastStep = (state: State, run: Id): Step | undefined => state.steps.filter((step) => step.run === run).at(-1)

/** Ends the running step, if there is one. */
export function endStep(state: State, run: Id, at: Moment, patch: Partial<Step> = {}): State {
  const step = lastStep(state, run)
  if (step === undefined || step.state !== 'running') return state
  return set(state, 'steps', step.id, { state: 'done', seconds: Math.max(1, Math.round((at - step.at - (step.rested ?? 0)) / 1000)), ...patch })
}
/** What a person told a run is read when a step of it has ended: their words, then what it made of each of them (steer.ts). */
export function hear(state: State, id: Id, at: Moment, cut = false): State {
  const { told } = get(state, 'runs', id)
  if (told === null) return state
  const heard = nextStep(set(state, 'runs', id, { told: null }), id, { at, seconds: 0, kind: 'message', doing: told.text, by: told.by })
  return told.text.split('\n').filter((line) => line.trim() !== '').reduce((next, line) => {
    const { plan, done, back } = understand(get(next, 'runs', id), line, cut)
    return nextStep(set(next, 'runs', id, { plan }), id, { at, seconds: 2, cents: 2, kind: 'thought', doing: 'Reading your message', done, back })
  }, heard)
}
/** The next step; the one before it ends with it. `seconds: null` runs on. */
export function nextStep(state: State, run: Id, step: Parameters<typeof stepsFor>[2][number], ended: Partial<Step> = {}): State {
  const { model } = setupOfRun(state, get(state, 'runs', run))
  const closed = hear(endStep(state, run, step.at, ended), run, step.at)
  const count = closed.steps.filter((each) => each.run === run).length
  const next = add(closed, 'steps', ...stepsFor(run, step.model ?? model, [{ ...step, cents: 0 }], count + 1))
  return step.cents === undefined ? next : charge(next, run, step.cents)
}
/** Money that a run has used up; it is booked on its last step. */
export function charge(state: State, run: Id, cents: Cents): State {
  const step = lastStep(state, run)
  const charged = set(state, 'runs', run, { cost: get(state, 'runs', run).cost + cents })
  if (step === undefined) return charged
  const model = step.model ?? setupOfRun(state, get(state, 'runs', run)).model
  return set(charged, 'steps', step.id, spend(costOf(step) * 100 + cents, model))
}

/** A step of the plan the run came with, by its text; what a person has put in may be called the same. */
export const ownStep = (plan: readonly PlanStep[], text: string): PlanStep | undefined => plan.find((step) => step.text === text && !step.byYou && step.state !== 'dropped')
/** The plan at a step, by its id or its text: what it was at is done. Without one it is at none. What it has passed over is still to do. */
export function planTo(state: State, id: Id, to?: string): State {
  const { plan } = get(state, 'runs', id)
  const next = to === undefined ? undefined : plan.find((step) => step.state !== 'dropped' && step.id === to) ?? ownStep(plan, to)
  return set(state, 'runs', id, { plan: plan.map((step) => (step === next ? { ...step, state: 'doing' } : step.state === 'doing' ? { ...step, state: 'done' } : step)) })
}

/** What a run does about a task somebody has given it, once it has read it. How: play/cues.ts. */
export const ofTask = ['Look for what it asks', 'Answer'] as const
/** The end of a run that has made something. */
export function finish(state: State, id: Id, line: string, at: Moment, results = 0): State {
  const run = get(state, 'runs', id)
  return turn(planTo(endStep(state, id, at), id), id, 'done', line, at, { results: run.results + results })
}

/** One line of history. */
export function log(state: State, entry: Omit<Entry, 'id'>): State {
  return add(state, 'entries', { id: nextId(state, 'entries', 'E-'), ...entry })
}
/** Whether somebody can give it something to do now. */
export const canStart = (agent: Agent): boolean => agent.paused === null && agent.live > 0
export const you = (state: State): Id => state.fleet[0]!.you
export const nameOf = (state: State, id: Id | null): string => find(state, 'people', id)?.name ?? find(state, 'agents', id)?.name ?? ''
