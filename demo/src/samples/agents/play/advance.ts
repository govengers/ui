// The simulation: advance(state, now) does everything that was due up to now, each thing at its own time.
// Pure, so a test can jump to any moment, and a jump gives the same as waiting.
import type { Cue, Moment, State } from '../model'
import { get } from '../rules/tables'
import { handlers } from './cues'
import { guard } from './guard'
import { duringRest } from './plan'

/** What somebody has asked for in this moment and is looking at: an answer in the chat, the cases of a test. */
const isAwaited = ({ kind }: Cue): boolean => kind === 'look' || kind === 'write' || kind === 'caseBack'

/** A cue rests while the fleet is paused, its run is stopped or asks about a limit, and while somebody holds live updates. */
function rests(state: State, cue: Cue, held: boolean): boolean {
  if (held && !isAwaited(cue)) return true
  if (cue.run === null) return false
  const run = get(state, 'runs', cue.run)
  return state.fleet[0]!.paused !== null || run.state === 'stopped' || run.limit === 'asked'
}

/** The next cue that will happen, or nothing. */
export function nextCue(state: State, held = false): Cue | undefined {
  return state.cues.reduce<Cue | undefined>((first, cue) => (rests(state, cue, held) || (first !== undefined && first.at <= cue.at) ? first : cue), undefined)
}

export function advance(state: State, now: Moment, held = false): State {
  let next = state
  for (let cue = nextCue(next, held); cue !== undefined && cue.at <= now; cue = nextCue(next, held)) {
    const due = cue
    const before = { ...next, cues: next.cues.filter((other) => other !== due) }
    next = guard(duringRest(before, handlers[due.kind]!(before, due), due.at), due.run, due.at)
  }
  return next
}
