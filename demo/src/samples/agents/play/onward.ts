// A run comes to the end of a step. It reads what it was told and goes on with its plan as it stands then:
// somebody may have taken a step out of it or put one in.
import type { Cue, Id, Moment, State, Step } from '../model'
import { still, waitingOf } from '../rules/desk'
import { endStep, finish, hear, planTo, turn } from '../rules/runs'
import { get, set } from '../rules/tables'
import { plan } from './plan'

/** `end`: its last sentence (`line`), how much came of it (`results`), and what its later steps have to know. */
export function onward(state: State, id: Id, at: Moment, end: Cue['given'], ended: Partial<Step> = {}): State {
  const heard = hear(endStep(state, id, at, ended), id, at)
  const { plan: steps, results: before } = get(heard, 'runs', id)
  const [line, results] = [String(end['line']), Number(end['results'] ?? 0)]
  const rest = { results: before + results }
  // As long as something else of it is open it has not ended: a question on the Desk, a letter that has not come back, another yes.
  const waits = waitingOf(heard, id)
  if (waits > 0) return turn(planTo(heard, id), id, 'yours', still(line, waits), at, rest)
  if (steps.some((step) => step.state === 'open')) return plan(heard, at, 'step', id, end)
  const letter = heard.cues.find((cue) => cue.run === id && cue.given['wait'] !== undefined)
  if (letter !== undefined) return turn(planTo(heard, id), id, 'waiting', String(letter.given['wait']), at, rest)
  return heard.cues.some((cue) => cue.run === id) ? set(heard, 'runs', id, rest) : finish(heard, id, line, at, results)
}
