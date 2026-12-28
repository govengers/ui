// The simulation: advance(state, now) does everything that was due up to now, each thing at its own time.
// Pure, so a test can jump to any moment, and a jump gives the same as waiting.
import type { Cue, Moment, State } from '../model'
import { get } from '../rules/tables'
import { handlers } from './cues'

/** What somebody has asked for in this moment and is looking at: an answer in the chat, the cases of a test. */
const isAwaited = ({ kind }: Cue): boolean => kind === 'look' || kind === 'write' || kind === 'caseBack'

/** A cue rests while the fleet is paused or its run is stopped, and while somebody holds live updates. */
function rests(state: State, cue: Cue, held: boolean): boolean {
  if (held && !isAwaited(cue)) return true
  return cue.run !== null && (state.fleet[0]!.paused !== null || get(state, 'runs', cue.run).state === 'stopped')
}

/** The next cue that will happen, or nothing. */
export function nextCue(state: State, held = false): Cue | undefined {
  return state.cues.reduce<Cue | undefined>((first, cue) => (rests(state, cue, held) || (first !== undefined && first.at <= cue.at) ? first : cue), undefined)
}

export function advance(state: State, now: Moment, held = false): State {
  let next = state
  for (let cue = nextCue(next, held); cue !== undefined && cue.at <= now; cue = nextCue(next, held)) {
    const due = cue
    next = handlers[due.kind]!({ ...next, cues: next.cues.filter((other) => other !== due) }, due)
  }
  return next
}

/** After a rest the cues of these runs come as much later as the rest was long: nothing is missed and nothing piles up. */
export function delay(state: State, by: number, runs: (run: string) => boolean = () => true): State {
  return by <= 0 ? state : { ...state, cues: state.cues.map((cue) => (cue.run !== null && runs(cue.run) ? { ...cue, at: cue.at + by } : cue)) }
}
