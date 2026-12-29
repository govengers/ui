// Payments an agent has asked about, worked through once more with another setup: what would have
// gone out alone, what it would still ask, what it would have left out.
import type { Id, RefundLine, Request, Setup, State } from '../model'
import { fareOf } from './fares'
import { get } from './tables'
import { workingOf } from './tests'

export interface Replay {
  request: Request
  /** All it asked about: what a person has left out is what the agent has to find itself. */
  lines: RefundLine[]
  alone: RefundLine[]
  asks: RefundLine[]
  /** Left out by itself, because the guest travelled later. */
  left: RefundLine[]
}
/** Those of one request; else the ones somebody has decided last, and as long as nobody has, the ones that wait longest. */
export function replayOf(state: State, agent: Id, setup: Setup, of?: Id): Replay | null {
  const all = state.requests.filter((each) => (of === undefined || each.id === of) && each.body.kind === 'payments' && get(state, 'runs', each.run).agent === agent)
  const request = all.filter(({ decidedAt }) => decidedAt !== null).sort((left, right) => left.decidedAt! - right.decidedAt!).at(-1) ?? all[0]
  if (request?.body.kind !== 'payments') return null
  const { habit, upTo } = workingOf(setup)
  const { lines } = request.body
  const left = habit === 'looks' ? lines.filter((line) => line.doubt !== null) : []
  const rest = lines.filter((line) => !left.includes(line))
  const alone = upTo === null ? [] : rest.filter((line) => fareOf(line.party) <= upTo)
  return { request, lines, alone, asks: rest.filter((line) => !alone.includes(line)), left }
}
