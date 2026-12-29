// How the server says no: with the reason and what it is about, never with a sentence. The words
// are in messages.ts (projects.refused.*), so that every language gets them; commands.ts reads them.
import { Refusal } from '../../../fake/query'

/** Each reason with what its sentence names. */
export interface Reasons {
  /** Done, while it still waits for others. */
  waits: { issue: string; others: string }
  /** A person of another team. */
  otherTeam: { person: string; team: string }
  /** The other one already waits for this one. */
  circle: { issue: string; other: string }
  notInReview: { issue: string }
  notInTriage: { issue: string }
  /** A report becomes work, or is turned down, only by an answer: with a person and an estimate, or with a reason. */
  notAccepted: { issue: string }
  /** Only what comes from outside waits to be accepted. */
  notReported: { issue: string }
  /** What is done counts in the cycle it was done in. */
  finished: { issue: string }
  /** Somebody has taken the box out of the text. */
  taskGone: { task: string }
  answered: Record<never, string>
  phaseDone: { phase: string }
  phaseBooked: { phase: string }
  phaseCircle: { phase: string; other: string }
  gateNotReady: { gate: string }
  /** Its day stands once everybody has signed. */
  gateSigned: { gate: string }
  /** Nothing begins after a gate: it asks, it does no work. */
  afterGate: { gate: string }
  notASigner: { gate: string }
  cycleClosed: { cycle: string }
}

export function refuse<Reason extends keyof Reasons>(reason: Reason, about: Reasons[Reason]): never {
  throw new Refusal('conflict', { reason, ...about })
}
