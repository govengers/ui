// What happens by itself. A cue is a row with a moment; play/advance.ts takes the ones that are due. Each
// handler below is a pure function of the state and may put the next cue in line. Nothing repeats for ever.
import { decideRequest } from '../commands/desk'
import { changedFiles } from '../data/today'
import { paymentFiles, revised } from '../data/files'
import { passesNow } from '../data/loop'
import { paymentReview, refusedRefund, restart, skerrinLines, skerrinRefunds } from '../data/requests'
import { cancelled } from '../data/titles'
import { testTakes } from '../data/cases'
import type { Cents, Cue, Id, Moment, RefundLine, Request, State, Step } from '../model'
import { still, waitingOf } from '../rules/desk'
import { kept, sumOf } from '../rules/fares'
import { changeOf } from '../rules/lines'
import { charge, endStep, finish, hear, lastStep, log, nameOf, nextStep, ownStep, planTo, turn, type ofTask } from '../rules/runs'
import { add, find, get, nextId, set } from '../rules/tables'
import { minute, second } from '../rules/time'
import { clock, count, euros, refunds } from '../rules/words'
import { mayNot } from './guard'
import { onward } from './onward'
import { plan } from './plan'
import { planned, planNext, stage } from './planned'
import { look, looked, takes, wrote } from './talk'

/** Who had booked the 17:40, which Refund clerk works on. */
const skerrin = cancelled.find(({ sailing }) => sailing === '17:40 from Skerrin')!.bookings

type Handler = (state: State, cue: Cue) => State
const say = (state: State, run: string, line: string, done: number, of: number): State => set(state, 'runs', run, { line, progress: { done, of } })

/** How a run does a step of its plan. `given`: what the step before knew. Ends with a cue, which goes on (onward.ts). */
type Script = ((state: State, run: Id, at: Moment, given: Cue['given'], text: string) => State) & { cents?: Cents }
/** It works for some seconds and says what came of it; then the plan goes on. */
const does = (step: { doing: string; done: string; seconds: number; cents: Cents; kind?: Step['kind']; asked?: string; back?: string }, end: Cue['given'] = {}): Script => Object.assign((state: State, run: Id, at: Moment, given: Cue['given']) => {
  const { seconds, back = '', ...what } = step
  const working = turn(nextStep(state, run, { at, seconds: null, ...what }), run, 'working', step.doing, at)
  return plan(working, at + seconds * second, 'stepEnds', run, { ...given, ...end, ...(back === '' ? {} : { back }) })
}, { cents: step.cents })
/** A step somebody has put in, or one of a task: in its own words. */
const ownCents = 6
const inItsWords: Script = (state, run, at, given, text) => does({ doing: text, done: text, seconds: Number(given['seconds'] ?? 8), cents: ownCents })(state, run, at, given, text)
/** The steps of a task: `looked` and `answer` came with it. */
const task: Record<(typeof ofTask)[number], Script> = {
  'Look for what it asks': (state, run, at, given) => does({ doing: 'Looking for what it asks', done: 'Looked for what it asks', back: String(given['looked']), seconds: 12, cents: ownCents })(state, run, at, given, ''),
  Answer: (state, run, at, given) => {
    const person = nameOf(state, get(state, 'runs', run).by)
    return does({ doing: `Answering ${person}`, done: `Answered ${person}`, back: String(given['answer']), kind: 'answer', seconds: 12, cents: ownCents })(state, run, at, given, '')
  },
}
const paidLine = (lines: readonly RefundLine[], told: string): string => (lines.length === 0 ? 'Nothing was paid' : `${lines.length} paid, ${euros(sumOf(lines))}, ${told}`)

const writeToGuests: Script = (state, run, at, given, text) => {
  const { body } = get(state, 'requests', String(given['request']))
  if (body.kind !== 'payments') return inItsWords(state, run, at, given, text)
  const lines = kept(body.lines)
  const guests = count(lines.length, ['guest', 'guests'])
  return does({ doing: `Writing to ${guests}`, done: `Wrote to ${guests}`, seconds: 6, cents: 7 }, { line: paidLine(lines, 'all guests written to') })(state, run, at, given, text)
}
/** The steps that are more than words, by run and text. What is not here is done in its own words. */
const scripts: Record<string, Script> = {
  'R-2418: Write to the guests': writeToGuests,
  'R-2422: Write to the guests': writeToGuests,
  'R-2417: Report to the quay': does({ doing: 'Reporting to the quay', done: 'Reported to the quay', back: '"13:20 to Tarnholm: 12 of 12 may load."', seconds: 4, cents: 2 }),
  'R-2419: Try a payment on the test site': does({ doing: 'Trying a payment on the test site', done: 'Tried a payment on the test site', asked: '€76.10 with the test card', back: 'Paid, and €14.80 of it refunded.', seconds: 14, cents: 19 }),
  'R-2419: Write the change note': does({ doing: 'Writing the change note', done: 'Wrote the change note', back: '"Payment library 8.3. A refund pays back at most what was paid."', seconds: 6, cents: 3 }),
  'R-2419: Ask for a review': (state, run, at) => {
    const { plan: whole } = get(state, 'runs', run)
    const steps = whole.filter((step) => step.state === 'done')
    const tried = ownStep(whole, 'Try a payment on the test site')?.state === 'done'
    const asked = nextStep(state, run, { at, seconds: 4, cents: 21, kind: 'question', doing: 'Asking for a review', done: 'Asked for a review' })
    const review = paymentReview(nextId(state, 'requests', 'A-'), at, tried, steps.filter(({ byYou }) => byYou).map(({ text }) => text))
    return turn(add(asked, 'requests', review), run, 'yours', 'Tested, waits for a review', at)
  },
  'R-2420: Release what agrees': does({ doing: 'Releasing 31 invoices', done: 'Released 31 invoices', back: 'All agree within €5.00.', seconds: 1, cents: 1 }, { line: '31 of 31 matched and released' }),
  /** Night watch has found the slow server and asks. */
  'R-2421: Remove the cause': (state, run, at) => {
    const asked = nextStep(state, run, { at, seconds: 3, cents: 6, kind: 'question', doing: 'Asking whether to restart server 2', done: 'Asked whether to restart server 2' })
    return turn(add(asked, 'requests', restart(nextId(state, 'requests', 'A-'), at)), run, 'yours', 'Server 2 is the cause, waits for your yes', at)
  },
  'R-2422: Look for later bookings': (state, run, at) => {
    const looks = nextStep(state, run, { at, seconds: null, cents: 4, doing: `Looking for later bookings of ${skerrin} guests`, done: `Looked for later bookings of ${skerrin} guests`, asked: 'bookings after 18 Nov 17:40, same guest' })
    return plan(turn(looks, run, 'working', 'Looking for later bookings', at, { progress: { done: 0, of: skerrin } }), at + 8 * second, 'laterBookings', run, { done: 1 })
  },
  'R-2422: Work out each amount': does({ doing: 'Working out each amount', done: 'Worked out each amount', back: `${count(skerrinLines.length, refunds)}, ${euros(sumOf(skerrinLines))}.`, seconds: 45, cents: 6 }),
  /** Refund clerk asks as it did for the 15:10. */
  'R-2422: Pay': (state, run, at) => {
    const n = count(skerrinLines.length, refunds)
    const asked = nextStep(state, run, { at, seconds: 6, cents: 9, kind: 'question', doing: `Asking to pay ${n}`, done: `Asked to pay ${n}` })
    return turn(add(asked, 'requests', skerrinRefunds(nextId(state, 'requests', 'A-'), at, skerrin)), run, 'yours', `Waits for your yes to ${n}`, at)
  },
}

export const handlers: Record<string, Handler> = {
  /** The next step of its plan. */
  step(state, { at, run, given }) {
    const next = get(state, 'runs', run!).plan.find((step) => step.state === 'open')!
    const script = (next.byYou ? undefined : scripts[`${run}: ${next.text}`] ?? (given['answer'] === undefined ? undefined : task[next.text as keyof typeof task])) ?? inItsWords
    const asks = mayNot(state, run!, at, { step: next, cents: script.cents ?? ownCents })
    if (asks !== undefined) return plan(asks, at, 'step', run, given)
    return script(planTo(state, run!, next.id), run!, at, given, next.text)
  },
  stepEnds(state, { at, run, given: { back, ...end } }) {
    return onward(state, run!, at, end, back === undefined ? {} : { back: String(back) })
  },

  /** Invoice matcher takes the next of its 31 invoices. */
  match(state, { at, given }) {
    const done = Number(given['done'])
    const next = charge(say(state, 'R-2420', 'Comparing with orders', done, 31), 'R-2420', 9)
    if (done < 31) return plan(set(next, 'runs', 'R-2420', { results: done }), at + 4 * second, 'match', 'R-2420', { done: done + 1 })
    return onward(next, 'R-2420', at, { line: '31 of 31 matched, none released', results: 1 }, { back: '31 agree within €5.00.' })
  },

  /** The checkout tests of the payment library count up, four at a time; one fails, the second round passes. */
  test(state, { at, given }) {
    const done = Math.min(218, Number(given['done']))
    const round = Number(given['round'])
    const next = say(state, 'R-2419', 'Running the checkout tests', done, 218)
    if (round === 1 && done >= 187) return testFails(next, at)
    if (done < 218) return plan(next, at + 2 * second, 'test', 'R-2419', { round, done: done + (round === 1 ? 4 : 10) })
    return onward(next, 'R-2419', at, { line: 'Tested, not merged' }, { back: '218 of 218 passed.' })
  },
  testAgain(state, { at }) {
    const fixed = nextStep(state, 'R-2419', { at, seconds: null, cents: 14, doing: 'Running the checkout tests', done: 'Ran the checkout tests', asked: 'bun test checkout' }, { back: 'Pays back what was paid at most, not what was ordered.' })
    const files = changedFiles().map((file) => (file.name === 'checkout/refund.ts' ? changeOf(paymentFiles[1]!) : file))
    return plan(say(set(fixed, 'runs', 'R-2419', { files }), 'R-2419', 'Running the checkout tests', 0, 218), at + 2 * second, 'test', 'R-2419', { round: 2, done: 8 })
  },

  /** Night watch has the three servers side by side. */
  findCause: (state, { at }) => onward(state, 'R-2421', at, { line: 'Server 2 is the cause, it was left as it is' }, { back: 'Servers 1 and 3 answer in 0.4 s, server 2 in 6.8 s. Its memory is 97% full.' }),

  /** The booking system answers again; Refund clerk reads the bookings of the 17:40. */
  bookingSystem: (state, { at }) => onward(state, 'R-2422', at, { line: `Looked at ${skerrin} bookings` }, { back: `Back at ${clock(at)}, second try.` }),
  laterBookings(state, { at, given }) {
    const done = Number(given['done'])
    const next = say(state, 'R-2422', 'Looking for later bookings', done, skerrin)
    if (done < skerrin) return plan(next, at + 8 * second, 'laterBookings', 'R-2422', { done: done + 1 })
    return onward(next, 'R-2422', at, { line: `Looked at ${skerrin} bookings` }, { back: `${skerrin - skerrinLines.length} of ${skerrin} guests travelled later.` })
  },

  /** One refund after the other, after ten seconds in which it can be taken back. `account`: the one whose guest is asked for another account. */
  pay(state, { at, run, given }) {
    const request = get(state, 'requests', String(given['request']))
    if (request.body.kind !== 'payments') return state
    const lines = kept(request.body.lines)
    const guest = given['on'] === undefined ? undefined : request.body.lines.find(({ id }) => id === given['account'])?.guest
    const asked = guest === undefined ? state : nextStep(state, run!, { at, seconds: 2, cents: 4, doing: `Asking ${guest} for an account`, done: `Asked ${guest} for an account`, back: 'By e-mail, with a link to a form.' })
    const line = lines[request.body.paid]
    const rest = { request: request.id }
    // Whoever is not paid is not written to.
    if (lines.length === 0) return onward(set(asked, 'runs', run!, { plan: get(asked, 'runs', run!).plan.map((step) => (step.text === 'Write to the guests' && !step.byYou ? { ...step, state: 'dropped' } : step)) }), run!, at, { ...rest, line: paidLine([], '') })
    const all = { ...rest, line: paidLine(lines, 'no guest was written to') }
    if (line === undefined) return onward(asked, run!, at, all)
    // The one it was unsure about, paid all the same.
    if (line.doubt !== null) return bankRefuses(asked, request, line, lines, at)
    const paid = request.body.paid + 1
    // Each counts as it is paid: what is stopped in the middle has paid some.
    let next = set(set(asked, 'requests', request.id, { body: { ...request.body, paid } }), 'runs', run!, { results: get(asked, 'runs', run!).results + 1 })
    // At the first one, and where it goes on after a stop.
    if (paid === 1 || given['on'] !== undefined) {
      const left = lines.slice(paid - 1)
      next = nextStep(next, run!, { at, seconds: null, doing: `Paying ${count(left.length, refunds)}`, done: `Paid ${count(left.length, refunds)}`, asked: `${count(left.length, ['booking', 'bookings'])}, ${euros(sumOf(left))}` })
    }
    next = say(set(next, 'steps', lastStep(next, run!)!.id, { back: `${line.id} ${line.guest} paid` }), run!, 'Paying refunds', paid, lines.length)
    return paid < lines.length ? plan(next, at + 2 * second, 'pay', run, rest) : plan(next, at + second, 'stepEnds', run, all)
  },
  /** The guest whose refund came back has named another account. */
  accountBack(state, { at, run, given }) {
    const request = get(state, 'requests', String(given['request']))
    if (request.body.kind !== 'payments') return state
    const lines = request.body.lines.map((each) => (each.id === given['account'] ? { ...each, choice: 'pay' as const, doubt: null } : each))
    const line = lines.find(({ id }) => id === given['account'])!
    const known = set(state, 'requests', request.id, { body: { ...request.body, lines, paid: request.body.paid + 1, refused: (request.body.refused ?? []).filter((id) => id !== given['account']) } })
    const told = ownStep(get(state, 'runs', run!).plan, 'Write to the guests')?.state === 'done'
    return does({ doing: `Paying ${line.id} to the new account`, done: `Paid ${line.id} to the new account`, asked: `1 booking, ${euros(sumOf([line]))}`, back: `${line.guest} has named an account.`, seconds: 4, cents: 3 }, { line: paidLine(kept(lines), told ? 'all guests written to' : 'to the new account'), results: 1 })(known, run!, at, {}, '')
  },

  /** What somebody has said yes to, once it can no longer be taken back. */
  carryOut(state, { at, run, given: { doing, done, seconds, step, soon: _, ...end } }) {
    const what = { doing: String(doing), done: String(done), seconds: Number(seconds) }
    // Something else of this run still waits for a person: it does this one thing meanwhile, and only then it counts.
    const waits = waitingOf(state, run!)
    if (waits > 0) return turn(nextStep(step === undefined ? state : planTo(state, run!, String(step)), run!, { at, cents: 3, ...what }), run!, 'yours', still(String(end['line']), waits), at, { results: get(state, 'runs', run!).results + Number(end['results'] ?? 0) })
    return does({ ...what, cents: 3 }, end)(step === undefined ? state : planTo(state, run!, String(step)), run!, at, {}, '')
  },
  /** What was heard on the phone stands with the request. */
  callOver(state, { at, given }) {
    const { id, run, body } = get(state, 'requests', String(given['request']))
    if (body.kind !== 'account' || body.call === undefined) return state
    const { name, says } = body.onFile
    return log(set(state, 'requests', id, { body: { ...body, call: { ...body.call, said: says } } }), { at, by: body.call.by, agent: null, run, text: `Heard from ${name}: "${says}"` })
  },
  /** Somebody outside has answered. */
  letterBack(state, { at, run, given: { doing, done, wait: _, ...end } }) {
    const what = { doing: String(doing), done: String(done), seconds: 8, cents: 4 }
    const waits = waitingOf(state, run!)
    if (waits === 0) return does(what, end)(state, run!, at, {}, '')
    const { results } = get(state, 'runs', run!)
    return turn(nextStep(state, run!, { at, ...what }), run!, 'yours', still(String(end['line']), waits), at, { results: results + Number(end['results'] ?? 0) })
  },
  /** A review that asked for changes: it changes what it can, */
  revise: (state, { at, run, given }) => plan(turn(nextStep(state, run!, { at, seconds: null, cents: 34, doing: 'Changing it on your comment', done: 'Looked into your comment' }), run!, 'working', 'Changing it on your comment', at), at + 15 * second, 'reviewAgain', run, given),
  /** and comes back as a new request. */
  reviewAgain(state, { at, run, given }) {
    const before = get(state, 'requests', String(given['request']))
    if (before.body.kind !== 'review') return state
    const [{ files: reviewed }, again] = [before.body, revised[run!]]
    const isNew = again !== undefined && again.files.some(({ after }, index) => after !== reviewed[index]?.after)
    const { files, checks, says } = isNew ? again : { ...before.body, says: 'It found nothing more to change for that.' }
    const next = nextStep(set(state, 'runs', run!, { files: files.map(changeOf) }), run!, { at, seconds: 3, cents: 12, kind: 'question', doing: 'Asking for a review again', done: 'Asked for a review again', back: `${checks}.` }, isNew ? { done: 'Changed it on your comment', back: says } : { back: says })
    const asked = add(next, 'requests', { ...before, id: nextId(state, 'requests', 'A-'), askedAt: at, lead: `You wrote: "${String(given['text'])}". ${says}`, body: { ...before.body, files: [...files], checks }, state: 'pending', decidedBy: null, decidedAt: null, answer: null })
    return turn(asked, run!, 'yours', isNew ? 'Changed on your comment, waits for a review' : 'Waits for a review', at)
  },

  /** After an interruption: it has read the message and takes up again what it was doing, unless that is what it was to leave out. */
  resume(state, { at, run, given }) {
    const doing = get(state, 'runs', run!).plan.find((step) => step.state === 'doing')?.id
    const heard = hear(set(state, 'runs', run!, { line: String(given['line']) }), run!, at, true)
    if (get(heard, 'runs', run!).plan.some((step) => step.id === doing && step.state === 'dropped')) return { ...heard, cues: heard.cues.map((cue) => (cue.run === run ? { ...cue, at } : cue)) }
    return given['doing'] === undefined ? heard : nextStep(heard, run!, { at, seconds: null, doing: String(given['doing']), done: String(given['done']), asked: String(given['asked']), after: Number(given['after']) })
  },
  /** The step somebody tried again passes where the cause of its failure is gone, else it fails once more. */
  tried(state, { at, run, given: { step, ...end } }) {
    const from = get(state, 'steps', String(step))
    const now = passesNow[from.asked]
    if (now !== undefined) return onward(state, run!, at, end, { back: now })
    return turn(endStep(state, run!, at, { state: 'failed', kind: 'error', done: from.done, back: from.back }), run!, 'failed', `Failed again: ${from.done}`, at)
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
    const of = test.cases.length
    const done = test.done + 1
    const next = set(state, 'tests', test.id, { done, state: done < of ? 'running' : 'done' })
    return done < of ? plan(next, at + (testTakes * second) / of, 'caseBack', null, given) : next
  },
}

/** A payment does not go through: what was paid stays paid, the rest waits for a person. */
function bankRefuses(state: State, request: Request, line: RefundLine, lines: readonly RefundLine[], at: Moment): State {
  const { id, run, body } = request
  if (body.kind !== 'payments') return state
  const paid = lines.indexOf(line)
  const tried = nextStep(state, run, { at, seconds: 5, state: 'failed', kind: 'error', doing: `Paying ${line.id}`, done: `Could not pay ${line.id}, two tries`, back: 'The bank: "Card replaced on 12 Nov, no payment to the old one."' }, { state: 'stopped', done: `Paid ${paid} of ${lines.length} refunds` })
  const known = set(tried, 'requests', id, { body: { ...body, refused: [...body.refused ?? [], line.id] } })
  const asked = add(known, 'requests', refusedRefund({ id: nextId(state, 'requests', 'A-'), run, at, of: request, line, paid: lines.slice(0, paid), left: lines.slice(paid + 1) }))
  return turn(asked, run, 'stuck', `${paid} of ${lines.length} paid, the bank refused ${line.id}`, at)
}

function testFails(state: State, at: Moment): State {
  const failed = endStep(state, 'R-2419', at, { state: 'failed', kind: 'error', done: 'Ran the checkout tests', back: '"refund of a partly paid order": 8.3 refuses to pay back more than was paid.' })
  const changing = nextStep(failed, 'R-2419', { at, seconds: null, cents: 21, doing: 'Changing refund.ts', done: 'Changed refund.ts' })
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
