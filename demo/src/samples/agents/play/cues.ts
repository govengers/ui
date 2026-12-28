// What happens by itself. A cue is a row with a moment; play/advance.ts takes the ones that are due. Each
// handler below is a pure function of the state and may put the next cue in line. Nothing repeats for ever.
import { decideRequest } from '../commands/desk'
import { changedFiles } from '../data/today'
import { paymentFiles } from '../data/files'
import { paymentReview, refusedRefund, restart, skerrinLines, skerrinRefunds } from '../data/requests'
import { cancelled } from '../data/titles'
import { testTakes } from '../data/cases'
import type { Cue, Moment, RefundLine, Request, State } from '../model'
import { kept, sumOf } from '../rules/fares'
import { changeOf } from '../rules/lines'
import { charge, endStep, finish, hear, lastStep, nextStep, planTo, turn } from '../rules/runs'
import { add, find, get, nextId, set } from '../rules/tables'
import { minute, second } from '../rules/time'
import { count, euros, refunds } from '../rules/words'
import { caseCount } from '../rules/tests'
import { plan } from './plan'
import { planned, planNext, stage } from './planned'
import { look, looked, takes, wrote } from './talk'

/** Who had booked the 17:40, which Refund clerk works on. */
const skerrin = cancelled.find(({ sailing }) => sailing === '17:40 from Skerrin')!.bookings

type Handler = (state: State, cue: Cue) => State
const say = (state: State, run: string, line: string, done: number, of: number): State => set(state, 'runs', run, { line, progress: { done, of } })

export const handlers: Record<string, Handler> = {
  /** Invoice matcher takes the next of its 31 invoices. */
  match(state, { at, given }) {
    const done = Number(given['done'])
    const next = charge(say(state, 'R-2420', 'Comparing with orders', done, 31), 'R-2420', 9)
    const matched = set(next, 'runs', 'R-2420', { results: done })
    if (done < 31) return plan(matched, at + 4 * second, 'match', 'R-2420', { done: done + 1 })
    const released = nextStep(matched, 'R-2420', { at: at - second, seconds: 1, doing: 'Releasing 31 invoices', done: 'Released 31 invoices', back: 'All agree within €5.00.' })
    return finish(released, 'R-2420', '31 of 31 matched and released', at)
  },

  /** The checkout tests of the payment library count up, four at a time; one fails, the second round passes. */
  test(state, { at, given }) {
    const done = Math.min(218, Number(given['done']))
    const round = Number(given['round'])
    const next = say(state, 'R-2419', 'Running the checkout tests', done, 218)
    if (round === 1 && done >= 187) return testFails(next, at)
    if (done < 218) return plan(next, at + 2 * second, 'test', 'R-2419', { round, done: done + (round === 1 ? 4 : 10) })
    const passed = nextStep(endStep(next, 'R-2419', at, { back: '218 of 218 passed.' }), 'R-2419', { at, seconds: null, cents: 22, doing: 'Trying a payment on the test site', done: 'Tried a payment on the test site', asked: '€76.10 with the test card', back: 'Paid, and €14.80 of it refunded.' })
    return plan(turn(planTo(passed, 'R-2419', 'Try a payment on the test site'), 'R-2419', 'working', 'Trying a payment on the test site', at), at + 20 * second, 'askReview', 'R-2419')
  },
  testAgain(state, { at }) {
    const fixed = nextStep(state, 'R-2419', { at, seconds: null, cents: 14, doing: 'Running the checkout tests again', done: 'Ran the checkout tests again', asked: 'bun test checkout' })
    const files = changedFiles().map((file) => (file.name === 'checkout/refund.ts' ? changeOf(paymentFiles[1]!) : file))
    return plan(say(set(fixed, 'runs', 'R-2419', { files }), 'R-2419', 'Running the checkout tests', 0, 218), at + 2 * second, 'test', 'R-2419', { round: 2, done: 8 })
  },
  askReview(state, { at }) {
    const asked = nextStep(state, 'R-2419', { at, seconds: 4, cents: 21, kind: 'question', doing: 'Asking for a review', done: 'Asked for a review' })
    return turn(planTo(add(asked, 'requests', paymentReview(nextId(state, 'requests', 'A-'), at)), 'R-2419', 'Ask for a review'), 'R-2419', 'yours', 'Tested, waits for a review', at)
  },

  /** Night watch has found the slow server and asks. */
  findCause(state, { at }) {
    const found = nextStep(state, 'R-2421', { at, seconds: 3, cents: 6, kind: 'question', doing: 'Asking whether to restart server 2', done: 'Asked whether to restart server 2' }, { back: 'Servers 1 and 3 answer in 0.4 s, server 2 in 6.8 s. Its memory is 97 % full.' })
    return turn(planTo(add(found, 'requests', restart(nextId(state, 'requests', 'A-'), at)), 'R-2421', 'Remove the cause'), 'R-2421', 'yours', 'Server 2 is the cause, waits for your yes', at)
  },

  /** The booking system answers again; Refund clerk reads the bookings of the 17:40, and asks as it did for the 15:10. */
  bookingSystem(state, { at }) {
    const back = nextStep(state, 'R-2422', { at, seconds: null, cents: 4, doing: `Looking for later bookings of ${skerrin} guests`, done: `Looked for later bookings of ${skerrin} guests`, asked: 'bookings after 18 Nov 17:40, same guest' }, { back: 'Back at 09:46, second try.' })
    return plan(turn(planTo(back, 'R-2422', 'Look for later bookings'), 'R-2422', 'working', 'Looking for later bookings', at, { progress: { done: 0, of: skerrin } }), at + 8 * second, 'laterBookings', 'R-2422', { done: 1 })
  },
  laterBookings(state, { at, given }) {
    const done = Number(given['done'])
    const next = say(state, 'R-2422', 'Looking for later bookings', done, skerrin)
    if (done < skerrin) return plan(next, at + 8 * second, 'laterBookings', 'R-2422', { done: done + 1 })
    const counted = nextStep(next, 'R-2422', { at, seconds: null, cents: 6, doing: 'Working out each amount', done: 'Worked out each amount' }, { back: `${skerrin - skerrinLines.length} of ${skerrin} guests travelled later.` })
    return plan(turn(planTo(counted, 'R-2422', 'Work out each amount'), 'R-2422', 'working', 'Working out each amount', at), at + 45 * second, 'askRefunds', 'R-2422')
  },
  askRefunds(state, { at }) {
    const n = count(skerrinLines.length, refunds)
    const asked = nextStep(state, 'R-2422', { at, seconds: 6, cents: 9, kind: 'question', doing: `Asking to pay ${n}`, done: `Asked to pay ${n}` }, { back: `${n}, ${euros(sumOf(skerrinLines))}.` })
    return turn(planTo(add(asked, 'requests', skerrinRefunds(nextId(state, 'requests', 'A-'), at, skerrin)), 'R-2422', 'Pay'), 'R-2422', 'yours', `Waits for your yes to ${n}`, at)
  },

  /** One refund after the other, after ten seconds in which it can be taken back. */
  pay(state, { at, run, given }) {
    const request = get(state, 'requests', String(given['request']))
    if (request.body.kind !== 'payments') return state
    const lines = kept(request.body.lines)
    const paid = request.body.paid + 1
    const line = lines[paid - 1] as RefundLine
    // The one it was unsure about, paid all the same.
    if (line.doubt !== null) return bankRefuses(state, request, line, lines, at)
    let next = set(state, 'requests', request.id, { body: { ...request.body, paid } })
    // At the first one, and where it goes on after a stop.
    if (paid === 1 || given['on'] !== undefined) {
      const rest = lines.slice(paid - 1)
      next = nextStep(next, run!, { at, seconds: null, doing: `Paying ${count(rest.length, refunds)}`, done: `Paid ${count(rest.length, refunds)}`, asked: `${rest.length} bookings, ${euros(sumOf(rest))}` })
    }
    next = say(set(next, 'steps', lastStep(next, run!)!.id, { back: `${line.id} ${line.guest} paid` }), run!, 'Paying refunds', paid, lines.length)
    if (paid < lines.length) return plan(next, at + 2 * second, 'pay', run, { request: request.id })
    const writing = nextStep(next, run!, { at: at + second, seconds: null, cents: 7, doing: `Writing to ${lines.length} guests`, done: `Wrote to ${lines.length} guests` })
    return plan(turn(planTo(writing, run!, 'Write to the guests'), run!, 'working', `Writing to ${lines.length} guests`, at), at + 6 * second, 'refunded', run, given)
  },
  refunded(state, { at, run, given }) {
    const { body } = get(state, 'requests', String(given['request']))
    if (body.kind !== 'payments') return state
    const lines = kept(body.lines)
    return finish(state, run!, `${lines.length} paid, ${euros(sumOf(lines))}, all guests written to`, at, lines.length)
  },

  /** The rest of a run once a person has answered: it does one thing more and is done. */
  carryOut(state, { at, run, given }) {
    const doing = String(given['doing'])
    const working = nextStep(turn(state, run!, 'working', doing, at), run!, { at, seconds: null, cents: 3, doing, done: String(given['done']) })
    return plan(working, at + Number(given['seconds']) * second, 'finish', run, { line: String(given['line']), results: Number(given['results'] ?? 0) })
  },
  finish: (state, { at, run, given }) => finish(state, run!, String(given['line']), at, Number(given['results'] ?? 0)),
  /** Somebody outside has answered. */
  letterBack(state, { at, run, given }) {
    const read = nextStep(state, run!, { at, seconds: null, cents: 4, doing: String(given['doing']), done: String(given['done']) })
    return plan(turn(read, run!, 'working', String(given['doing']), at), at + 8 * second, 'finish', run, { line: String(given['line']), results: Number(given['results'] ?? 0) })
  },
  /** A review that asked for changes comes back as a new request. */
  reviewAgain(state, { at, run, given }) {
    const before = get(state, 'requests', String(given['request']))
    const next = nextStep(state, run!, { at, seconds: 3, cents: 12, kind: 'question', doing: 'Asking for a review again', done: 'Asked for a review again' }, { back: 'All tests passed.' })
    const again = add(next, 'requests', { ...before, id: nextId(state, 'requests', 'A-'), askedAt: at, lead: `Changed as you asked: "${String(given['text'])}"`, state: 'pending', decidedBy: null, decidedAt: null, answer: null })
    return turn(again, run!, 'yours', 'Changed as you asked, waits for a review', at)
  },
  /** After an interruption: it has read the message and takes up again what it was doing. */
  resume(state, { at, run, given }) {
    const line = set(state, 'runs', run!, { line: String(given['line']) })
    return given['doing'] === undefined ? hear(line, run!, at) : nextStep(line, run!, { at, seconds: null, doing: String(given['doing']), done: String(given['done']), asked: String(given['asked']) })
  },
  /** A run somebody or the clock has started: reads, works, is done. */
  work(state, { at, run, given }) {
    const current = get(state, 'runs', run!)
    const steps = current.plan.filter((step) => step.state === 'open' || step.state === 'doing')
    const [, next] = steps
    if (next === undefined) return finish(state, run!, String(given['line']), at, 1)
    const working = nextStep(planTo(state, run!, next.text), run!, { at, seconds: null, cents: 6, doing: next.text })
    return plan(turn(working, run!, 'working', next.text, at), at + 12 * second, 'work', run, given)
  },

  /** What the clock starts (planned.ts). */
  planned,
  stage,

  /** A colleague answers a request that still waits: with the same command, in their name. */
  colleague(state, { at, given }) {
    const { you } = state.fleet[0]!
    const outcome = decideRequest(set(state, 'fleet', 'fleet', { you: String(given['who']) }), { request: String(given['request']), answer: String(given['answer']) }, at)
    return 'refused' in outcome ? state : set(outcome.state, 'fleet', 'fleet', { you })
  },

  /** An answer in the chat (talk.ts). Somebody may have deleted the conversation while its run had stopped. */
  look: (state, { at, run, given }) => (find(state, 'messages', String(given['message'])) === undefined && run !== null ? finish(state, run, 'The conversation is gone', at) : looked(state, String(given['message']), at)),
  write: (state, { at, run, given }) => (find(state, 'messages', String(given['message'])) === undefined && run !== null ? finish(state, run, 'The conversation is gone', at) : wrote(state, String(given['message']), at)),

  /** The cases of a test come back one after the other, four seconds in all. */
  caseBack(state, { at, given }) {
    const test = get(state, 'tests', String(given['test']))
    if (test.state !== 'running') return state
    const of = caseCount(state, test.set)
    const done = test.done + 1
    const next = set(state, 'tests', test.id, { done, state: done < of ? 'running' : 'done' })
    return done < of ? plan(next, at + (testTakes * second) / of, 'caseBack', null, given) : next
  },
}

/** A payment does not go through: what was paid stays paid, the rest waits for a person. */
function bankRefuses(state: State, { id, run }: Request, line: RefundLine, lines: readonly RefundLine[], at: Moment): State {
  const paid = lines.indexOf(line)
  const tried = nextStep(state, run, { at, seconds: 5, state: 'failed', kind: 'error', doing: `Paying ${line.id}`, done: `Could not pay ${line.id}, two tries`, back: 'The bank: "Card replaced on 12 Nov, no payment to the old one."' }, { state: 'stopped', done: `Paid ${paid} of ${lines.length} refunds` })
  const asked = add(tried, 'requests', refusedRefund({ id: nextId(state, 'requests', 'A-'), run, at, of: id, line, paid, left: count(lines.length - paid - 1, refunds) }))
  return turn(asked, run, 'stuck', `${paid} of ${lines.length} paid, the bank refused ${line.id}`, at)
}

function testFails(state: State, at: Moment): State {
  const failed = endStep(state, 'R-2419', at, { state: 'failed', kind: 'error', done: 'A checkout test failed, 187 of 218', back: '"refund of a partly paid order": 8.3 refuses to pay back more than was paid.' })
  const changing = nextStep(failed, 'R-2419', { at, seconds: null, cents: 21, doing: 'Changing refund.ts', done: 'Changed refund.ts', back: 'Pays back what was paid at most, not what was ordered.' })
  return plan(turn(changing, 'R-2419', 'working', 'One test failed, changing refund.ts', at), at + 6 * second, 'testAgain', 'R-2419')
}

/** Everything that happens by itself after the application has opened. */
export function openingScript(state: State, opened: Moment): State {
  // Handbook has answered Hanne after five seconds.
  let next = plan(state, opened + 5 * second - takes(get(state, 'messages', 'M-9')) + look, 'look', 'R-2423', { message: 'M-9' })
  next = plan(next, opened + 4 * second, 'match', 'R-2420', { done: 23 })
  next = plan(next, opened + 2 * second, 'test', 'R-2419', { round: 1, done: 135 })
  next = plan(next, opened + 45 * second, 'findCause', 'R-2421')
  next = plan(next, opened + 4 * minute, 'bookingSystem', 'R-2422')
  // Priya Raman, whose agent it is, has Nordkai on the phone.
  next = plan(next, opened + 5 * minute, 'colleague', null, { who: 'priya', request: 'A-317', answer: 'approve' })
  return next.schedules.reduce((all, { id }) => planNext(all, id, opened), next)
}
