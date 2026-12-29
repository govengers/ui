// The answers to what waits on the Desk. Every yes leaves ten seconds to take it back before the agent
// goes on; what follows is put in line as cues (play/cues.ts).
import type { Id, Moment, Request, RequestState, Run, State } from '../model'
import { plan, wake } from '../play/plan'
import { invoiced, isPending, openLines, optionOf, still, waitingOf } from '../rules/desk'
import { kept, sumOf } from '../rules/fares'
import { finish, lastStep, planTo, turn, you } from '../rules/runs'
import { find, get, set } from '../rules/tables'
import { second } from '../rules/time'
import { count, euros, refunds, titleOf } from '../rules/words'
import { done, log, refuse, type Command, type Outcome, type Refused } from './command'

/** So long everything can be taken back. */
export const grace = 10 * second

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
  // Whoever sees the run in the fleet reads the same number.
  return done(set(set(state, 'requests', id, { body: { ...body, lines } }), 'runs', request.run, { line: `Waits for your yes to ${count(kept(lines).length, refunds)}` }))
}

/** Calls the number that was on file before the letter came. What is said there stands with the request, for everybody. */
export const callSupplier: Command<{ request: Id }> = (state, { request: id }, at) => {
  const request = open(state, id)
  if ('refused' in request) return request
  const { body } = request
  if (body.kind !== 'account') return refuse('gone')
  if (body.call !== undefined) return refuse(body.call.said === null ? 'calling' : 'called', { name: body.onFile.name })
  const calling = set(state, 'requests', id, { body: { ...body, call: { at, by: you(state), said: null } } })
  return done(plan(log(calling, at, `Called ${body.onFile.name}, ${body.onFile.phone}`, { run: request.run }), at + 4 * second, 'callOver', null, { request: id }))
}

export interface Decision {
  request: Id
  /** `approve`, `decline`, or what the request itself offers: an option, `ask`, `mail`, `upload`, `byHand`. */
  answer: string
  /** Why not, for a decline: one of the reasons the Desk offers for this kind (desk/answers.ts), or words of one's own. */
  reason?: string
  /** What was typed: the digits, a comment, an own answer, the letter; or the name of the file that was chosen. */
  text?: string
  /** The bookings that were ticked in the moment of the yes. Done again after an undo it is a yes to these, and to no others. */
  lines?: readonly Id[]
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

type Answering = (state: State, request: Request, decision: Decision, at: Moment) => Outcome
const decline: Answering = (state, request, { reason = '' }, at) => {
  if (reason.trim() === '') return refuse('reason', undefined, 'reason')
  const settled = settle(state, request, 'declined', 'decline', at, reason)
  const logged = log(settled, at, `Declined: ${request.short.replace('{n} ', '')}`, { run: request.run })
  if (request.body.kind === 'question' && isHeld(request.body)) return done(countAsked(stopHere(logged, request, at), request, 'declined'), 'declined', { title: request.short })
  const { body, run } = request
  const said = (next: State): Outcome => done(countAsked(next, request, 'declined'), 'declined', { title: request.short.replace('{n} ', '') })
  // One trailer stays, the others are to go: the quay loads only what it has heard of.
  if (body.kind === 'scan') return said(goOn(logged, request, at, `${body.trailer} stays here, tells the quay in 10 seconds`, { doing: 'Reporting to the quay', done: `Told the quay that ${body.trailer} stays here`, step: 'Report to the quay', seconds: 3, line: `${body.fine} complete, ${body.trailer} stays on the quay` }))
  const left = waitingOf(logged, run)
  const letter = logged.cues.find((cue) => cue.run === run && cue.given['wait'] !== undefined)
  // Payments that had stopped at one line: what is paid is paid, the others are not.
  const isStop = body.kind === 'question' && body.stopped !== undefined
  const line = isStop ? 'Stopped, the other refunds were not paid' : declinedLine[body.kind]
  // Another question of this run, a yes that is being carried out, or a letter it has written, goes on without this one.
  const soon = logged.cues.find((cue) => cue.run === run && cue.given['soon'] !== undefined)
  if (left > 0) return said(turn(logged, run, 'yours', still(line, left), at))
  if (soon !== undefined) return said(turn(logged, run, 'working', String(soon.given['soon']), at))
  if (letter !== undefined) return said(turn(logged, run, 'waiting', String(letter.given['wait']), at))
  if (isStop) return said(turn(logged, run, 'stopped', line, at))
  // What it has brought before stays, whichever of its questions got the no: only a run that has nothing ends with it.
  const { results } = get(logged, 'runs', run)
  return said(results > 0 ? finish(logged, run, `${results} matched and released, ${line.replace('Declined, ', '')}`, at) : turn(logged, run, 'declined', line, at))
}
const declinedLine: Record<Exclude<Request['body']['kind'], 'scan'>, string> = {
  payments: 'Declined, nothing was paid', difference: 'Declined, the invoice stays open', account: 'Declined, the old account stays', question: 'No answer, the sailing stays as planned',
  review: 'Declined, nothing was merged', restart: 'Not restarted, it goes on watching server 2', send: 'Declined, nothing was sent',
}

interface Then {
  doing: string
  done: string
  seconds: number
  line: string
  results?: number
  /** The step of its plan that begins with it, by its text; without one it still belongs to the present step. */
  step?: string
}
/** The run goes on: its line at once, what it does and what came of it when the ten seconds are over. */
function goOn(state: State, request: Request, at: Moment, line: string, { results = 0, ...then }: Then): State {
  const waits = waitingOf(state, request.run)
  const next = plan(state, at + grace, 'carryOut', request.run, { ...then, results, soon: line })
  // Two requests of one run: the run stays with the person until the last one is answered, and what was decided is done all the same.
  return waits > 0 ? turn(next, request.run, 'yours', still(line, waits), at) : turn(next, request.run, 'working', line, at)
}
/** Somebody outside was asked: the answer comes, whatever else of this run still waits for a person. `line` says for whom it waits. */
function wait(state: State, request: Request, at: Moment, line: string, seconds: number, then: { doing: string; done: string; line: string; results?: number }): State {
  const waits = waitingOf(state, request.run)
  const sent = plan(state, at + seconds * second, 'letterBack', request.run, { ...then, results: then.results ?? 0, wait: line })
  return waits > 0 ? turn(sent, request.run, 'yours', still(line, waits), at) : turn(sent, request.run, 'waiting', line, at)
}

const accept: Record<Request['body']['kind'], Answering> = {
  payments(state, request, { lines: seen }, at) {
    const { body } = request
    if (body.kind !== 'payments') return refuse('gone')
    const [unsettled] = openLines(request)
    if (unsettled !== undefined) return refuse('line', { booking: unsettled }, unsettled)
    const lines = kept(body.lines)
    if (seen !== undefined && (seen.length !== lines.length || lines.some(({ id }) => !seen.includes(id)))) return refuse('otherLines')
    const sum = euros(sumOf(lines))
    const approved = set(settle(state, request, 'approved', 'approve', at), 'requests', request.id, { body: { ...body, approved: lines.map(({ id }) => id) } })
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
    // They know nothing about it: no digits make that right.
    if (body.call?.said) return refuse('notTheirs', { name: body.onFile.name })
    const digits = text.replace(/\D/g, '')
    if (digits === '') return refuse('digits', undefined, 'digits')
    if (digits !== lastFour(body.after)) return refuse('digitsWrong', { name: body.supplier }, 'digits')
    const confirmed = log(settle(state, request, 'approved', 'approve', at), at, `Confirmed the new account of ${body.supplier} by phone`, { run: request.run })
    return done(countAsked(goOn(confirmed, request, at, 'Waits 10 seconds, then changes the account', { doing: 'Changing the bank account', done: 'Changed the bank account', seconds: 3, line: `Account of ${body.supplier} changed`, results: 1 }), request, 'approved'), 'account', { name: body.supplier })
  },
  question(state, request, { answer, text = '' }, at) {
    const { body } = request
    if (body.kind !== 'question') return refuse('gone')
    const option = body.options.find(({ id }) => id === answer) ?? optionOf(body, text)
    if (isHeld(body) || body.stopped !== undefined) {
      // Money, limits and rights hang on it: words that nobody can read for certain are no yes.
      if (option === undefined) return refuse('choose')
      return body.stopped === undefined ? letOn(state, request, option.id, option.label, at) : payOn(state, request, body.stopped, option.id, option.label, at)
    }
    const words = option?.label ?? text.trim()
    if (words === '') return refuse('answer', undefined, 'answer')
    const answered = log(settle(state, request, 'answered', words, at), at, `Answered: ${words}`, { run: request.run })
    return done(countAsked(goOn(answered, request, at, `"${words}", finishes the draft`, { doing: 'Finishing the draft', done: 'Finished the draft', step: 'Hand the draft over for printing', seconds: 6, line: option === undefined ? `Draft is ready for printing, the 22:40 as you wrote: "${titleOf(words, 60)}"` : `Draft with ${option.id === 'cancel' ? 41 : 42} sailings is ready for printing`, results: 1 }), request, 'approved'), 'answered', { answer: words })
  },
  review(state, request, { answer, text = '' }, at) {
    if (answer === 'changes') {
      if (text.trim() === '') return refuse('comment', undefined, 'comment')
      const sent = log(settle(state, request, 'answered', 'changes', at, text), at, `Asked for changes: ${text.trim()}`, { run: request.run })
      return done(countAsked(plan(turn(sent, request.run, 'working', 'Works on your comment', at), at + grace, 'revise', request.run, { request: request.id, text: text.trim() }), request, 'changed'), 'changes')
    }
    const merged = log(settle(state, request, 'approved', 'approve', at), at, 'Approved the change', { run: request.run })
    return done(countAsked(goOn(merged, request, at, 'Waits 10 seconds, then merges', { doing: 'Merging the change', done: 'Merged the change', step: 'Merge', seconds: 5, line: 'Merged, live with the next version on Tuesday', results: 1 }), request, 'approved'), 'merged')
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
      const file = text.trim()
      if (file === '') return refuse('emptyFile')
      const given = log(settle(state, request, 'answered', 'upload', at), at, `Gave it a new scan of ${body.trailer}: ${file}`, { run: request.run })
      return done(goOn(given, request, at, `Has ${file}, reads it in 10 seconds`, { doing: `Reading ${file}`, done: `Read ${file}`, seconds: 4, ...all }), 'uploaded', { trailer: body.trailer, file })
    }
    const taken = log(settle(state, request, 'answered', 'byHand', at), at, `Checks ${body.trailer} by hand`, { run: request.run })
    return done(goOn(taken, request, at, `${body.fine} complete, tells the quay in 10 seconds`, { doing: 'Reporting to the quay', done: `Told the quay that ${body.trailer} is checked by hand`, step: 'Report to the quay', seconds: 3, line: `${body.fine} complete, ${body.trailer} is checked by hand` }), 'byHand', { trailer: body.trailer })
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
    const approved = log(settle(state, request, 'approved', 'approve', at), at, `Approved version ${body.version} of the notice to ${body.count} bookings`, { run: request.run })
    return done(countAsked(goOn(approved, request, at, 'Waits 10 seconds, then sends', { doing: `Writing to ${body.count} bookings`, done: `Wrote to ${body.count} bookings`, step: 'Send it', seconds: 6, line: `${body.count} bookings told by e-mail and text message`, results: 1 }), request, 'approved'), 'sent', { n: body.count })
  },
}
/** Payments that had stopped at one line go on without it. Its guest may be asked for another account, and is paid when the answer is there. */
function payOn(state: State, request: Request, { request: id, line }: { request: Id; line: Id }, option: string, words: string, at: Moment): Outcome {
  const { body } = get(state, 'requests', id)
  if (body.kind !== 'payments') return refuse('gone')
  const lines = body.lines.map((each) => (each.id === line ? { ...each, choice: 'leave' as const } : each))
  const left = set(settle(state, request, 'answered', words, at), 'requests', id, { body: { ...body, lines } })
  const others = kept(lines).length
  const waiting = turn(left, request.run, 'working', others > body.paid ? 'Waits 10 seconds, then pays the others' : 'Waits 10 seconds, then goes on', at, { progress: others === 0 ? null : { done: body.paid, of: others } })
  const asks = option === 'transfer'
  const next = plan(log(waiting, at, `Answered: ${words}`, { run: request.run }), at + grace, 'pay', request.run, { request: id, on: 1, ...(asks ? { account: line } : {}) })
  const guest = lines.find((each) => each.id === line)?.guest ?? ''
  return done(asks ? plan(next, at + 60 * second, 'accountBack', request.run, { request: id, account: line, wait: `Waits for the account of ${guest}` }) : next, 'answered', { answer: words })
}

type Question = Extract<Request['body'], { kind: 'question' }>
/** Everything the run has in line rests until this is answered: it is at a limit, or at a step it may not do without a yes. */
const isHeld = ({ limit, step }: Question): boolean => limit !== undefined || step !== undefined
/** With a yes it goes on: without a limit, or with this one step of its plan and no other. Its cues have rested since it asked (play/advance.ts). */
function letOn(state: State, request: Request, option: string, words: string, at: Moment): Outcome {
  const answered = log(settle(state, request, 'answered', words, at), at, `Answered: ${words}`, { run: request.run })
  if (option === 'stop') return done(countAsked(stopHere(answered, request, at), request, 'declined'), 'answered', { answer: words })
  const run = get(state, 'runs', request.run)
  const { step } = request.body as Question
  const free: Partial<Run> = step === undefined ? { limit: 'lifted' } : { asks: undefined, may: [...(run.may ?? []), step] }
  const on = turn(answered, run.id, 'working', lastStep(state, run.id)?.doing ?? run.title, at, { progress: run.progress, ...free })
  return done(countAsked(wake(on, run, at), request, 'approved'), 'answered', { answer: words })
}
/** It stays where it is. Whoever lets it go on later has lifted the limit too; for a step that needs a yes it asks again. */
const stopHere = (state: State, request: Request, at: Moment): State => {
  const run = get(state, 'runs', request.run)
  const isLimit = (request.body as Question).limit !== undefined
  return wake(turn(state, run.id, 'stopped', isLimit ? 'Stopped at its limit' : 'Ended here by you, what it has done is kept', at, { progress: run.progress, ...(isLimit ? { limit: 'lifted' as const } : { asks: undefined }) }), run, at)
}

export const lastFour = (account: string): string => account.replace(/\s/g, '').slice(-4)

/** What people did with an agent's requests this month stands beside the switch that lets it act alone. */
function countAsked(state: State, request: Request, what: 'approved' | 'changed' | 'declined'): State {
  const run = get(state, 'runs', request.run)
  const { id, tools } = get(state, 'agents', run.agent)
  return set(state, 'agents', id, { tools: tools.map((tool) => (tool.id === request.tool && tool.asked !== null ? { ...tool, used: tool.used + 1, asked: { ...tool.asked, [what]: tool.asked[what] + 1 } } : tool)) })
}
