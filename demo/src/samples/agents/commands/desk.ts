// The answers to what waits on the Desk. Every yes leaves ten seconds to take it back before the agent
// goes on; what follows is put in line as cues (play/cues.ts).
import type { Id, Moment, Request, RequestState, State } from '../model'
import { plan } from '../play/plan'
import { invoiced, isPending, openLines } from '../rules/desk'
import { fareOf, kept, sumOf } from '../rules/fares'
import { planTo, turn, you } from '../rules/runs'
import { find, get, set } from '../rules/tables'
import { second } from '../rules/time'
import { count, euros, refunds } from '../rules/words'
import { done, log, refuse, type Command, type Outcome, type Refused } from './command'

/** So long everything can be taken back. */
export const grace = 10 * second
export const reasons = ['amount', 'guest', 'later', 'other'] as const

/** Somebody else was faster, or the request is gone. */
function open(state: State, id: Id): Request | Refused {
  const request = find(state, 'requests', id)
  if (request === undefined) return refuse('gone')
  if (!isPending(request)) return refuse('decided', { name: find(state, 'people', request.decidedBy)?.name ?? '' })
  return request
}

/** Leaves a booking out of a payment run, or takes it back in. */
export const setRefundLine: Command<{ request: Id; line: Id; pay: boolean }> = (state, { request: id, line, pay }) => {
  const request = open(state, id)
  if ('refused' in request) return request
  const { body } = request
  if (body.kind !== 'payments') return refuse('gone')
  const lines = body.lines.map((each) => (each.id === line ? { ...each, choice: pay ? 'pay' as const : 'leave' as const } : each))
  if (kept(lines).length === 0) return refuse('noLine')
  return done(set(state, 'requests', id, { body: { ...body, lines } }))
}

export interface Decision {
  request: Id
  /** `approve`, `decline`, or what the request itself offers: an option, `ask`, `mail`, `upload`, `byHand`. */
  answer: string
  /** Why not, for a decline; one of `reasons`, or words of one's own. */
  reason?: string
  /** What was typed: the digits, a comment, an own answer, the letter. */
  text?: string
}

export const decideRequest: Command<Decision> = (state, decision, at) => {
  const request = open(state, decision.request)
  if ('refused' in request) return request
  if (decision.answer === 'decline') return decline(state, request, decision, at)
  return accept[request.body.kind](state, request, decision, at)
}

/** Writes down what was decided. */
function settle(state: State, request: Request, as: RequestState, answer: string, at: Moment, reason: string | null = null): State {
  return set(state, 'requests', request.id, { state: as, decidedBy: you(state), decidedAt: at, answer, reason })
}
/** What else of the same run still waits for a person. */
const others = (state: State, request: Request): Request[] => state.requests.filter((other) => other.run === request.run && other.id !== request.id && isPending(other))

type Answering = (state: State, request: Request, decision: Decision, at: Moment) => Outcome
const decline: Answering = (state, request, { reason = '' }, at) => {
  if (reason.trim() === '') return refuse('reason', undefined, 'reason')
  const settled = settle(state, request, 'declined', 'decline', at, reason)
  const logged = log(settled, at, `Declined: ${request.short.replace('{n} ', '')}`, { run: request.run })
  const left = others(state, request).length
  const next = left > 0 ? turn(logged, request.run, 'yours', `${left} still ${left === 1 ? 'waits' : 'wait'} for you`, at) : turn(logged, request.run, 'declined', request.body.kind === 'question' && request.body.stopped !== undefined ? 'Stopped, the other refunds were not paid' : declinedLine[request.body.kind], at)
  return done(countAsked(next, request, 'declined'), 'declined', { title: request.short.replace('{n} ', '') })
}
const declinedLine: Record<Request['body']['kind'], string> = {
  payments: 'Declined, nothing was paid', difference: 'Declined, the invoice stays open', account: 'Declined, the old account stays', question: 'No answer, the sailing stays as planned',
  review: 'Declined, nothing was merged', scan: 'Closed without a declaration', restart: 'Not restarted, it goes on watching server 2', send: 'Declined, nothing was sent',
}

/** The run goes on: its line at once, what it does when the ten seconds are over. */
function goOn(state: State, request: Request, at: Moment, line: string, then: { doing: string; done: string; seconds: number; line: string; results?: number }): State {
  const waits = others(state, request).length
  // Two requests of one run: the run stays with the person until the last one is answered.
  if (waits > 0) return turn(state, request.run, 'yours', `${then.line.replace(/\.$/, '')}, ${waits} still ${waits === 1 ? 'waits' : 'wait'} for you`, at, { results: get(state, 'runs', request.run).results + (then.results ?? 0) })
  return plan(turn(state, request.run, 'working', line, at), at + grace, 'carryOut', request.run, { doing: then.doing, done: then.done, seconds: then.seconds, line: then.line, results: then.results ?? 0 })
}
function wait(state: State, request: Request, at: Moment, line: string, seconds: number, then: { doing: string; done: string; line: string; results?: number }): State {
  const waits = others(state, request).length
  if (waits > 0) return turn(state, request.run, 'yours', `${line}, ${waits} still ${waits === 1 ? 'waits' : 'wait'} for you`, at)
  return plan(turn(state, request.run, 'waiting', line, at), at + seconds * second, 'letterBack', request.run, { doing: then.doing, done: then.done, line: then.line, results: then.results ?? 0 })
}

const accept: Record<Request['body']['kind'], Answering> = {
  payments(state, request, _, at) {
    const { body } = request
    if (body.kind !== 'payments') return refuse('gone')
    const [unsettled] = openLines(request)
    if (unsettled !== undefined) return refuse('line', { booking: unsettled }, unsettled)
    const lines = kept(body.lines)
    const sum = euros(sumOf(lines))
    const approved = settle(state, request, 'approved', 'approve', at)
    const waiting = turn(planTo(approved, request.run, 'Pay'), request.run, 'working', 'Waits 10 seconds before the first payment', at)
    const logged = log(waiting, at, `Approved ${count(lines.length, refunds)}, ${sum}${lines.length < body.lines.length ? `, left out ${body.lines.filter((line) => line.choice === 'leave').map(({ id }) => id).join(', ')}` : ''}`, { run: request.run })
    const counted = countAsked(logged, request, lines.length < body.lines.length ? 'changed' : 'approved')
    return done(plan(counted, at + grace, 'pay', request.run, { request: request.id }), 'refunds', { n: lines.length })
  },
  difference(state, request, { answer, text = '' }, at) {
    const { body } = request
    if (body.kind !== 'difference') return refuse('gone')
    if (answer === 'ask') {
      const asked = log(settle(state, request, 'answered', 'ask', at, text), at, `Asked ${body.supplier} about invoice ${body.invoice}`, { run: request.run })
      return done(countAsked(wait(asked, request, at, `${body.supplier} was asked`, 90, { doing: `Reading the answer of ${body.supplier}`, done: `Read the answer of ${body.supplier}`, line: `${body.supplier} corrected the invoice to €0.780, released`, results: 1 }), request, 'changed'), 'asked', { name: body.supplier })
    }
    const sum = euros(invoiced(body).invoiced)
    const paid = log(settle(state, request, 'approved', 'approve', at), at, `Approved invoice ${body.invoice}, ${sum}`, { run: request.run })
    return done(countAsked(goOn(paid, request, at, `Waits 10 seconds, then releases ${sum}`, { doing: `Releasing invoice ${body.invoice}`, done: `Released invoice ${body.invoice}`, seconds: 3, line: `${get(state, 'runs', request.run).results + 1} matched and released`, results: 1 }), request, 'approved'), 'invoice', { invoice: body.invoice, name: body.supplier })
  },
  account(state, request, { text = '' }, at) {
    const { body } = request
    if (body.kind !== 'account') return refuse('gone')
    const digits = text.replace(/\D/g, '')
    if (digits === '') return refuse('digits', undefined, 'digits')
    if (digits !== lastFour(body.after)) return refuse('digitsWrong', { name: body.supplier }, 'digits')
    const confirmed = log(settle(state, request, 'approved', 'approve', at), at, `Confirmed the new account of ${body.supplier} by phone`, { run: request.run })
    return done(countAsked(goOn(confirmed, request, at, 'Waits 10 seconds, then changes the account', { doing: 'Changing the bank account', done: 'Changed the bank account', seconds: 3, line: `Account of ${body.supplier} changed`, results: 1 }), request, 'approved'), 'account', { name: body.supplier })
  },
  question(state, request, { answer, text = '' }, at) {
    const { body } = request
    if (body.kind !== 'question') return refuse('gone')
    const option = body.options.find(({ id }) => id === answer)
    const words = option?.label ?? text.trim()
    if (words === '') return refuse('answer', undefined, 'answer')
    if (body.stopped !== undefined) return payOn(state, request, body.stopped, words, at)
    const answered = log(settle(state, request, 'answered', words, at), at, `Answered: ${words}`, { run: request.run })
    return done(countAsked(goOn(answered, request, at, `"${words}", finishes the draft`, { doing: 'Finishing the draft', done: 'Finished the draft', seconds: 6, line: option?.id === 'cancel' ? 'Draft with 41 sailings is ready for printing' : 'Draft with 42 sailings is ready for printing', results: 1 }), request, 'approved'), 'answered', { answer: words })
  },
  review(state, request, { answer, text = '' }, at) {
    if (answer === 'changes') {
      if (text.trim() === '') return refuse('comment', undefined, 'comment')
      const sent = log(settle(state, request, 'answered', 'changes', at, text), at, `Asked for changes: ${text.trim()}`, { run: request.run })
      return done(countAsked(plan(turn(sent, request.run, 'working', 'Works on your comment', at), at + 25 * second, 'reviewAgain', request.run, { request: request.id, text: text.trim() }), request, 'changed'), 'changes')
    }
    const merged = log(settle(state, request, 'approved', 'approve', at), at, 'Approved the change', { run: request.run })
    return done(countAsked(goOn(merged, request, at, 'Waits 10 seconds, then merges', { doing: 'Merging the change', done: 'Merged the change', seconds: 5, line: 'Merged, live with the next version on Tuesday', results: 1 }), request, 'approved'), 'merged')
  },
  scan(state, request, { answer, text = '' }, at) {
    const { body } = request
    if (body.kind !== 'scan') return refuse('gone')
    const all = { line: `All ${body.of} complete`, results: 1 }
    if (answer === 'mail') {
      if (text.trim() === '') return refuse('mail', undefined, 'mail')
      const sent = log(settle(state, request, 'answered', 'mail', at), at, `Wrote to ${body.haulier}`, { run: request.run })
      return done(countAsked(wait(sent, request, at, `Waits for ${body.haulier}`, 75, { doing: 'Reading the new scan', done: 'Read the new scan', ...all }), request, 'approved'), 'mailed', { name: body.haulier })
    }
    if (answer === 'upload') {
      const given = log(settle(state, request, 'answered', 'upload', at), at, `Gave it a new scan of ${body.trailer}`, { run: request.run })
      return done(goOn(given, request, at, 'Has a new scan, reads it in 10 seconds', { doing: 'Reading the new scan', done: 'Read the new scan', seconds: 4, ...all }), 'uploaded', { trailer: body.trailer })
    }
    const taken = log(settle(state, request, 'answered', 'byHand', at), at, `Checks ${body.trailer} by hand`, { run: request.run })
    return done(turn(planTo(taken, request.run), request.run, 'done', `${body.fine} complete, ${body.trailer} is checked by hand`, at), 'byHand', { trailer: body.trailer })
  },
  restart(state, request, _, at) {
    const { body } = request
    if (body.kind !== 'restart') return refuse('gone')
    const approved = log(settle(state, request, 'approved', 'approve', at), at, `Approved the restart of ${body.what}`, { run: request.run })
    return done(countAsked(goOn(approved, request, at, `Waits 10 seconds, then restarts ${body.what}`, { doing: `Restarting ${body.what}`, done: `Restarted ${body.what}`, seconds: body.seconds, line: 'Server 2 answers in 0.4 s again', results: 1 }), request, 'approved'), 'restarted', { what: body.what })
  },
  send(state, request, _, at) {
    const { body } = request
    if (body.kind !== 'send') return refuse('gone')
    const approved = log(settle(state, request, 'approved', 'approve', at), at, `Approved the notice to ${body.count} bookings`, { run: request.run })
    return done(countAsked(goOn(approved, request, at, 'Waits 10 seconds, then sends', { doing: `Writing to ${body.count} bookings`, done: `Wrote to ${body.count} bookings`, seconds: 6, line: `${body.count} bookings told by e-mail and text message`, results: 1 }), request, 'approved'), 'sent', { n: body.count })
  },
}
/** Payments that had stopped at one line go on without it. */
function payOn(state: State, request: Request, { request: id, line }: { request: Id; line: Id }, words: string, at: Moment): Outcome {
  const { body } = get(state, 'requests', id)
  if (body.kind !== 'payments') return refuse('gone')
  const lines = body.lines.map((each) => (each.id === line ? { ...each, choice: 'leave' as const } : each))
  const left = set(settle(state, request, 'answered', words, at), 'requests', id, { body: { ...body, lines } })
  const waiting = turn(left, request.run, 'working', 'Waits 10 seconds, then pays the others', at, { progress: { done: body.paid, of: kept(lines).length } })
  return done(plan(log(waiting, at, `Answered: ${words}`, { run: request.run }), at + grace, 'pay', request.run, { request: id, on: 1 }), 'answered', { answer: words })
}
export const lastFour = (account: string): string => account.replace(/\s/g, '').slice(-4)

/** What people did with an agent's requests this month stands beside the switch that lets it act alone. */
function countAsked(state: State, request: Request, what: 'approved' | 'changed' | 'declined'): State {
  const run = get(state, 'runs', request.run)
  const { id, tools } = get(state, 'agents', run.agent)
  return set(state, 'agents', id, { tools: tools.map((tool) => (tool.id === request.tool && tool.asked !== null ? { ...tool, used: tool.used + 1, asked: { ...tool.asked, [what]: tool.asked[what] + 1 } } : tool)) })
}

/** What the rule "alone up to so much" would have done with what was just approved (Change this, under Why you). */
export const wouldPayAlone = (request: Request, limit: number): { alone: number; of: number } => {
  const lines = request.body.kind === 'payments' ? kept(request.body.lines).filter((line) => line.choice === 'pay') : []
  return { alone: lines.filter((line) => fareOf(line.party) <= limit).length, of: lines.length }
}
