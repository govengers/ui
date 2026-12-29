// The simulation: advance(state, now) does everything that was due up to now, each thing at its own time.
// Pure, so a test can jump to any moment, and a jump gives the same as waiting.
import type { Cue, Id, Moment, State } from '../model'
import { restsSince } from '../rules/runs'
import { find, get } from '../rules/tables'
import { handlers } from './cues'
import { guard } from './guard'
import { duringRest } from './plan'

/** What somebody has asked for in this moment and is looking at: an answer in the chat, the cases of a test. */
const isAwaited = ({ kind }: Cue): boolean => kind === 'look' || kind === 'write' || kind === 'caseBack'

/** A cue rests while the fleet is paused or what it belongs to is stopped or asks first, and while somebody holds live updates. */
function rests(state: State, cue: Cue, held = false): boolean {
  if (held && !isAwaited(cue)) return true
  if (cue.kind === 'caseBack') return get(state, 'tests', String(cue.given['test'])).state === 'stopped'
  return cue.run !== null && stands(state, cue.run)
}
/** A run stands still: the fleet rests, or it does by itself. */
const stands = (state: State, run: Id): boolean => state.fleet[0]!.paused !== null || restsSince(find(state, 'runs', run)) !== undefined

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

/** After a way back: what `was` at rest and goes on now comes as much later as it has rested, or a stop taken back would do everything at once; and that time was no work, as after Resume and Let it go on. */
export function goOnAfter(was: State, now: State, rested: number): State {
  if (rested <= 0) return now
  const woke = (run: Id): boolean => stands(was, run) && !stands(now, run)
  const later = <Row extends { rested?: number }>(row: Row): Row => ({ ...row, rested: (row.rested ?? 0) + rested })
  return {
    ...now,
    cues: now.cues.map((cue) => (rests(was, cue) && !rests(now, cue) ? { ...cue, at: cue.at + rested } : cue)),
    runs: now.runs.map((run) => (run.state === 'working' && woke(run.id) ? later(run) : run)),
    steps: now.steps.map((step) => (step.state === 'running' && woke(step.run) ? later(step) : step)),
  }
}
