// What happens by itself. A cue is a row with a moment; play/advance.ts takes the ones that are due. Each
// handler below is a pure function of the state and may put the next cue in line. Nothing repeats for ever.
import { batteryAnswer } from '../data/threads'
import { changedFiles } from '../data/today'
import { paymentFiles } from '../data/files'
import { paymentReview, restart } from '../data/requests'
import { testTakes } from '../data/cases'
import type { Cue, Id, Moment, PlanStep, RefundLine, Schedule, State } from '../model'
import { kept, sumOf } from '../rules/fares'
import { changeOf } from '../rules/lines'
import { charge, endStep, finish, hear, lastStep, nextStep, planTo, turn } from '../rules/runs'
import { add, find, get, nextId, set } from '../rules/tables'
import { minute, second } from '../rules/time'
import { count, euros, refunds } from '../rules/words'
import { caseCount } from '../rules/tests'

/** Puts something in line. */
export function plan(state: State, at: Moment, kind: string, run: string | null = null, given: Cue['given'] = {}): State {
  // Ids of the clock and the kind: the same cue twice at one moment would be a mistake.
  return add(state, 'cues', { id: `${kind}:${run ?? ''}:${Object.values(given).join(':')}:${at}`, at, kind, run, given })
}

/** A run of a schedule begins: by the clock, or by hand when there is a `by`. */
export function scheduled(state: State, { agent: id, title }: Schedule, at: Moment, by: Id | null): { state: State; run: Id } {
  const agent = get(state, 'agents', id)
  const run = nextId(state, 'runs', 'R-')
  const steps = ['Read what there is', 'Work through it', 'Write down the result'].map((text, index): PlanStep => ({ id: `${run}/${index + 1}`, text, state: index === 0 ? 'doing' : 'open' }))
  const added = add(state, 'runs', { id: run, agent: id, version: agent.live, title, state: 'working', line: 'Reading what there is', progress: null, from: by === null ? 'schedule' : 'person', by, startedAt: at, since: at, before: [], cost: 0, results: 0, plan: steps, files: [], told: null, continues: null })
  const begun = nextStep(added, run, { at, seconds: null, cents: 1, doing: 'Reading what there is', done: 'Read what there is' })
  return { state: plan(begun, at + 8 * second, 'work', run, { line: by === null ? 'Done' : 'Done, started by hand' }), run }
}

type Handler = (state: State, cue: Cue) => State
const say = (state: State, run: string, line: string, done: number, of: number): State => set(state, 'runs', run, { line, progress: { done, of } })

export const handlers: Record<string, Handler> = {
  /** Handbook answers Hanne, in her conversation and in its run. */
  answerHanne(state, { at }) {
    const told = set(state, 'messages', 'M-9', { ...batteryAnswer, state: 'done', words: batteryAnswer.text.split(' ').length, at })
    const written = nextStep(told, 'R-2423', { at: at - 2 * second, seconds: 2, cents: 5, kind: 'answer', doing: 'Answering Hanne Birk', done: 'Answered Hanne Birk', back: batteryAnswer.text })
    return finish(written, 'R-2423', 'Answered Hanne Birk in 47 s', at, 1)
  },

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
    return turn(planTo(add(asked, 'requests', paymentReview(at)), 'R-2419', 'Ask for a review'), 'R-2419', 'yours', 'Tested, waits for a review', at)
  },

  /** Night watch has found the slow server and asks. */
  findCause(state, { at }) {
    const found = nextStep(state, 'R-2421', { at, seconds: 3, cents: 6, kind: 'question', doing: 'Asking whether to restart server 2', done: 'Asked whether to restart server 2' }, { back: 'Servers 1 and 3 answer in 0.4 s, server 2 in 6.8 s. Its memory is 97 % full.' })
    return turn(planTo(add(found, 'requests', restart(at)), 'R-2421', 'Remove the cause'), 'R-2421', 'yours', 'Server 2 is the cause, waits for your yes', at)
  },

  /** The booking system answers again; Refund clerk reads the 19 bookings of the 17:40. */
  bookingSystem(state, { at }) {
    const back = nextStep(state, 'R-2422', { at, seconds: null, cents: 4, doing: 'Looking for later bookings of 19 guests', done: 'Looked for later bookings of 19 guests', asked: 'bookings after 18 Nov 17:40, same guest' }, { back: 'Back at 09:46, second try.' })
    return plan(turn(planTo(back, 'R-2422', 'Look for later bookings'), 'R-2422', 'working', 'Looking for later bookings', at, { progress: { done: 0, of: 19 } }), at + 8 * second, 'laterBookings', 'R-2422', { done: 1 })
  },
  laterBookings(state, { at, given }) {
    const done = Number(given['done'])
    const next = say(state, 'R-2422', 'Looking for later bookings', done, 19)
    if (done < 19) return plan(next, at + 8 * second, 'laterBookings', 'R-2422', { done: done + 1 })
    const counted = nextStep(next, 'R-2422', { at, seconds: null, cents: 6, doing: 'Working out each amount', done: 'Worked out each amount' }, { back: '4 of 19 guests travelled later.' })
    return turn(planTo(counted, 'R-2422', 'Work out each amount'), 'R-2422', 'working', 'Working out each amount', at)
  },

  /** One refund after the other, after ten seconds in which it can be taken back. */
  pay(state, { at, run, given }) {
    const request = get(state, 'requests', String(given['request']))
    if (request.body.kind !== 'payments') return state
    const lines = kept(request.body.lines)
    const paid = request.body.paid + 1
    const line = lines[paid - 1] as RefundLine
    let next = set(state, 'requests', request.id, { body: { ...request.body, paid } })
    if (paid === 1) next = nextStep(next, run!, { at, seconds: null, doing: `Paying ${count(lines.length, refunds)}`, done: `Paid ${count(lines.length, refunds)}`, asked: `${lines.length} bookings, ${euros(sumOf(lines))}` })
    next = say(set(next, 'steps', lastStep(next, run!)!.id, { back: `${line.id} ${line.guest} paid` }), run!, 'Paying refunds', paid, lines.length)
    if (paid < lines.length) return plan(next, at + 2 * second, 'pay', run, given)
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

  /** A planned run that somebody moved to today begins, unless it was left out, turned off or paused since. */
  scheduled(state, { at, given }) {
    const schedule = get(state, 'schedules', String(given['schedule']))
    const from = Number(given['from'])
    const waits = schedule.on && !schedule.skipped.includes(from) && schedule.moved.some((each) => each.from === from && each.to === at)
    return waits && state.fleet[0]!.paused === null && get(state, 'agents', schedule.agent).paused === null ? scheduled(state, schedule, at, null).state : state
  },

  /** An answer in the chat: it reads for a moment, then its words come in. */
  write(state, { at, given }) {
    const message = find(state, 'messages', String(given['message']))
    if (message === undefined || message.state === 'stopped') return state
    const all = message.text.split(' ').length
    const words = Math.min(all, message.words + 3)
    const next = set(state, 'messages', message.id, { words, state: words < all ? 'writing' : 'done' })
    return words < all ? plan(next, at + 120, 'write', null, given) : next
  },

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

function testFails(state: State, at: Moment): State {
  const failed = endStep(state, 'R-2419', at, { state: 'failed', kind: 'error', done: 'A checkout test failed, 187 of 218', back: '"refund of a partly paid order": 8.3 refuses to pay back more than was paid.' })
  const changing = nextStep(failed, 'R-2419', { at, seconds: null, cents: 21, doing: 'Changing refund.ts', done: 'Changed refund.ts', back: 'Pays back what was paid at most, not what was ordered.' })
  return plan(turn(changing, 'R-2419', 'working', 'One test failed, changing refund.ts', at), at + 6 * second, 'testAgain', 'R-2419')
}

/** Everything that happens by itself after the application has opened. */
export function openingScript(state: State, opened: Moment): State {
  let next = plan(state, opened + 5 * second, 'answerHanne', 'R-2423')
  next = plan(next, opened + 4 * second, 'match', 'R-2420', { done: 23 })
  next = plan(next, opened + 2 * second, 'test', 'R-2419', { round: 1, done: 135 })
  next = plan(next, opened + 45 * second, 'findCause', 'R-2421')
  return plan(next, opened + 4 * minute, 'bookingSystem', 'R-2422')
}
