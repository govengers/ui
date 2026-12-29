// What the decision bar offers for each kind of request: the yes with what it does, the ways between yes and
// no, and the no with the reasons one can have here. A question has its answers in the body and needs no third way out.
import type { Request } from '../model'
import { amountOf, openLines } from '../rules/desk'
import { kept } from '../rules/fares'

export interface Offer {
  /** What decideRequest is told. */
  answer: string
  label: string
  params?: Record<string, string | number>
  /** For the plural of the label. */
  n?: number
  danger?: boolean
  /** Opens something first: the letter, a comment, a file; or leads to the booking that is still open. */
  asks?: 'mail' | 'comment' | 'file' | 'line'
}

export function offersOf(request: Request, euro: (cents: number) => string): Offer[] {
  const { body } = request
  const sum = euro(amountOf(request) ?? 0)
  // As long as one is undecided nothing can be paid: the button leads there, and says so.
  const [undecided] = openLines(request)
  if (undecided !== undefined) return [{ answer: undecided, label: 'decideFirst', params: { booking: undecided }, asks: 'line' }]
  if (body.kind === 'payments') return [{ answer: 'approve', label: 'payments', params: { n: kept(body.lines).length, sum }, n: kept(body.lines).length }]
  if (body.kind === 'difference') return [{ answer: 'approve', label: 'difference', params: { sum } }, { answer: 'ask', label: 'askSupplier' }]
  // Who was called knows nothing about it: then there is nothing to confirm.
  if (body.kind === 'account') return body.call?.said ? [] : [{ answer: 'approve', label: 'account', danger: true }]
  if (body.kind === 'review') return [{ answer: 'approve', label: 'review' }, { answer: 'changes', label: 'changes', asks: 'comment' }]
  if (body.kind === 'scan') return [{ answer: 'mail', label: 'mail', asks: 'mail' }, { answer: 'upload', label: 'upload', asks: 'file' }, { answer: 'byHand', label: 'byHand' }]
  if (body.kind === 'restart') return [{ answer: 'approve', label: 'restart', params: { what: body.what } }]
  if (body.kind === 'send') return [{ answer: 'approve', label: 'send', params: { n: body.count } }]
  return []
}

export interface No {
  /** What it does, on the button that asks why and on the one that says it. */
  label: 'decline' | 'keepAccount' | 'leaveTrailer' | 'stopPayments'
  reasons: readonly string[]
  /** There is nothing left but this: then it leads. */
  leads?: boolean
}
/** Whoever looks after the agent reads the reason, so it has to be one that fits: nobody finds a "wrong amount" in a scan that is cut. */
export function noOf({ body }: Request): No | undefined {
  switch (body.kind) {
    case 'payments': return { label: 'decline', reasons: ['amount', 'guest', 'later', 'other'] }
    case 'difference': return { label: 'decline', reasons: ['amount', 'notOrdered', 'later', 'other'] }
    case 'account': return { label: 'keepAccount', reasons: ['notTheirs', 'unreached', 'other'], leads: Boolean(body.call?.said) }
    case 'scan': return { label: 'leaveTrailer', reasons: ['tooLate', 'noAnswer', 'other'] }
    case 'review': return { label: 'decline', reasons: ['notTheCause', 'otherWay', 'later', 'other'] }
    case 'restart': return { label: 'decline', reasons: ['later', 'handled', 'other'] }
    case 'send': return { label: 'decline', reasons: ['wording', 'guest', 'later', 'other'] }
    // Payments that stopped at one line can also be ended there.
    case 'question': return body.stopped === undefined ? undefined : { label: 'stopPayments', reasons: ['checkList', 'later', 'other'] }
  }
}
