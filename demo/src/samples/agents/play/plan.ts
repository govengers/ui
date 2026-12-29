// What is in line to happen by itself. Commands and the simulation both put things here.
import type { Cue, Moment, State } from '../model'
import { add } from '../rules/tables'

/** Puts something in line. */
export function plan(state: State, at: Moment, kind: string, run: string | null = null, given: Cue['given'] = {}): State {
  // Ids of the clock and the kind: the same cue twice at one moment would be a mistake.
  return add(state, 'cues', { id: `${kind}:${run ?? ''}:${Object.values(given).join(':')}:${at}`, at, kind, run, given })
}

/** After a rest the cues of these runs come as much later as the rest was long: nothing is missed and nothing piles up. */
export function delay(state: State, by: number, runs: (run: string) => boolean = () => true): State {
  return by <= 0 ? state : { ...state, cues: state.cues.map((cue) => (cue.run !== null && runs(cue.run) ? { ...cue, at: cue.at + by } : cue)) }
}
