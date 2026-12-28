// What the decision bar offers for each kind of request: the yes with what it does, and the ways between
// yes and no. A question has its answers in the body, so its bar holds only the no.
import type { Request } from '../model'
import { amountOf } from '../rules/desk'
import { kept } from '../rules/fares'

export interface Offer {
  /** What decideRequest is told. */
  answer: string
  label: string
  params?: Record<string, string | number>
  /** For the plural of the label. */
  n?: number
  danger?: boolean
  /** Opens something first: the letter, a comment, a file. */
  asks?: 'mail' | 'comment' | 'file'
}

export function offersOf(request: Request, euro: (cents: number) => string): Offer[] {
  const { body } = request
  const sum = euro(amountOf(request) ?? 0)
  if (body.kind === 'payments') return [{ answer: 'approve', label: 'payments', params: { n: kept(body.lines).length, sum }, n: kept(body.lines).length }]
  if (body.kind === 'difference') return [{ answer: 'approve', label: 'difference', params: { sum } }, { answer: 'ask', label: 'askSupplier' }]
  if (body.kind === 'account') return [{ answer: 'approve', label: 'account', danger: true }]
  if (body.kind === 'review') return [{ answer: 'approve', label: 'review' }, { answer: 'changes', label: 'changes', asks: 'comment' }]
  if (body.kind === 'scan') return [{ answer: 'mail', label: 'mail', asks: 'mail' }, { answer: 'upload', label: 'upload', asks: 'file' }, { answer: 'byHand', label: 'byHand' }]
  if (body.kind === 'restart') return [{ answer: 'approve', label: 'restart', params: { what: body.what } }]
  if (body.kind === 'send') return [{ answer: 'approve', label: 'send', params: { n: body.count } }]
  return []
}
