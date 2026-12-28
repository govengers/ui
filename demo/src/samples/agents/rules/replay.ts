// The last payments an agent has asked about, worked through once more with another setup: what would have
// gone out alone, what it would still ask, what it would have left out.
import type { Id, RefundLine, Request, Setup, State } from '../model'
import { fareOf, kept } from './fares'
import { get } from './tables'
import { workingOf } from './tests'

export interface Replay {
  request: Request
  /** The lines a person has kept, or all of them while nobody has decided. */
  lines: RefundLine[]
  alone: RefundLine[]
  asks: RefundLine[]
  /** Left out by itself, because the guest travelled later. */
  left: RefundLine[]
}
export function replayOf(state: State, agent: Id, setup: Setup): Replay | null {
  const request = state.requests.filter((each) => each.body.kind === 'payments' && get(state, 'runs', each.run).agent === agent).at(-1)
  if (request?.body.kind !== 'payments') return null
  const { habit, upTo } = workingOf(setup)
  // An agent that looks first leaves out what a person has left out; for the others the question is what a person has kept.
  const lines = habit === 'looks' ? request.body.lines : kept(request.body.lines)
  const left = habit === 'looks' ? lines.filter((line) => line.doubt !== null) : []
  const rest = lines.filter((line) => !left.includes(line))
  const alone = upTo === null ? [] : rest.filter((line) => fareOf(line.party) <= upTo)
  return { request, lines, alone, asks: rest.filter((line) => !alone.includes(line)), left }
}
