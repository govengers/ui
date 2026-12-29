// What is in line to happen by itself. Commands and the simulation both put things here.
import type { Cue, Id, Moment, Run, State } from '../model'
import { add } from '../rules/tables'

/** Puts something in line. */
export function plan(state: State, at: Moment, kind: string, run: string | null = null, given: Cue['given'] = {}): State {
  // Ids of the clock and the kind: the same cue twice at one moment would be a mistake.
  return add(state, 'cues', { id: `${kind}:${run ?? ''}:${Object.values(given).join(':')}:${at}`, at, kind, run, given })
}

/** After a rest the cues of a run come as much later as it rested: nothing is missed and nothing piles up. A step in the middle of which it rested was not at work meanwhile. */
export function delay(state: State, by: (run: Id) => number): State {
  const cues = state.cues.map((cue) => { const rest = cue.run === null ? 0 : by(cue.run); return rest > 0 ? { ...cue, at: cue.at + rest } : cue })
  const steps = state.steps.map((step) => { const rest = step.state === 'running' ? by(step.run) : 0; return rest > 0 ? { ...step, rested: (step.rested ?? 0) + rest } : step })
  return { ...state, cues, steps }
}
/** A run that was stopped, or has asked about its limit, goes on. As long as the fleet rests, that rest is counted when it ends. */
export const wake = (state: State, { id, since }: Run, at: Moment): State => delay(state, (run) => (run === id ? (state.fleet[0]!.paused?.at ?? at) - since : 0))

/** What is put in line while the fleet rests has the rest behind it already when that ends: ten seconds are ten seconds from then on. */
export function duringRest(before: State, after: State, at: Moment): State {
  const [was, is] = [before.fleet[0]!.paused, after.fleet[0]!.paused]
  if (was === null || is === null || before.cues === after.cues) return after
  const known = new Set(before.cues.map(({ id }) => id))
  return { ...after, cues: after.cues.map((cue) => (cue.run === null || known.has(cue.id) ? cue : { ...cue, at: cue.at - (at - was.at) })) }
}
