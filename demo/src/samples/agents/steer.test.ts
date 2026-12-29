// What a person changes while a run works is what the run does: a step taken out of its plan or put in, a word
// to it, a limit; and a run ends only when nothing of it is still open.
import { describe, expect, test } from 'bun:test'
import { commands, perform, type CommandName, type InputOf } from './commands'
import { startState } from './data/start'
import type { Moment, Request, Run, State } from './model'
import { advance } from './play/advance'
import { amountOf, wordsOf } from './rules/desk'
import { canContinue } from './rules/runs'
import { outputOf } from './rules/outputs'
import { understand } from './rules/steer'
import { find, get } from './rules/tables'
import { opening, second } from './rules/time'
import { stepsOf } from './rules/trace'

const start = startState(opening)
const at = (seconds: number): Moment => opening + seconds * second
const after = (state: State, seconds: number): State => advance(state, at(seconds))
function run<Name extends CommandName>(state: State, name: Name, input: InputOf<Name>, seconds = 0): State {
  const outcome = perform(commands[name] as never, state, input, at(seconds))
  if ('refused' in outcome) throw new Error(`${name}: ${outcome.refused.key}`)
  return outcome.state
}
const refused = <Name extends CommandName>(state: State, name: Name, input: InputOf<Name>, seconds = 0): string | null => {
  const outcome = perform(commands[name] as never, state, input, at(seconds))
  return 'refused' in outcome ? outcome.refused.key.replace('agents.refused.', '') : null
}
const did = (state: State, id: string): string[] => stepsOf(state, get(state, 'runs', id)).map((step) => (step.state === 'running' ? step.doing : step.done))
const planOf = (state: State, id: string): string[] => get(state, 'runs', id).plan.map((step) => `${step.state}: ${step.text}`)
const asks = (state: State, id: string): Request => state.requests.filter((request) => request.run === id).at(-1)!
const stepId = (state: State, id: string, text: string): string => get(state, 'runs', id).plan.find((step) => step.text === text)!.id

describe('the plan of a run', () => {
  test('left alone, it does all of it in its order', () => {
    const over = after(start, 120)
    expect(did(over, 'R-2419').slice(-4)).toEqual(['Ran the checkout tests', 'Tried a payment on the test site', 'Wrote the change note', 'Asked for a review'])
    expect(asks(over, 'R-2419').lead).toBe('Three files changed. A payment on the test site went through and was refunded.')
  })
  test('what was taken out is not done, and the review does not claim it', () => {
    const over = after(run(start, 'editPlan', { run: 'R-2419', drop: stepId(start, 'R-2419', 'Try a payment on the test site') }), 120)
    expect(did(over, 'R-2419')).not.toContain('Tried a payment on the test site')
    expect(asks(over, 'R-2419').lead).toBe('Three files changed. No payment was tried on the test site.')
    expect(planOf(over, 'R-2419')).toContain('dropped: Try a payment on the test site')
  })
  test('what was moved up is done earlier', () => {
    const over = after(run(start, 'editPlan', { run: 'R-2419', move: stepId(start, 'R-2419', 'Write the change note'), by: -1 }), 120)
    expect(did(over, 'R-2419').slice(-3)).toEqual(['Wrote the change note', 'Tried a payment on the test site', 'Asked for a review'])
  })
  test('what was added is done, also by a run whose own steps are over', () => {
    const over = after(run(start, 'editPlan', { run: 'R-2420', add: 'Tell Priya' }), 120)
    expect(did(over, 'R-2420').slice(-2)).toEqual(['Released 31 invoices', 'Tell Priya'])
    expect(get(over, 'runs', 'R-2420')).toMatchObject({ state: 'done', line: '31 of 31 matched and released', results: 31 })
  })
  test('what is added comes before the review, so that it is reviewed too', () => {
    const added = run(start, 'editPlan', { run: 'R-2419', add: 'Tell Oskar' })
    expect(planOf(added, 'R-2419').slice(-2)).toEqual(['open: Tell Oskar', 'open: Ask for a review'])
    expect(asks(after(added, 140), 'R-2419').did).toEndWith('As you told it: "Tell Oskar".')
  })
  test('without the release nothing is released, and it says so', () => {
    const over = after(run(start, 'editPlan', { run: 'R-2420', drop: stepId(start, 'R-2420', 'Release what agrees') }), 120)
    expect(get(over, 'runs', 'R-2420')).toMatchObject({ state: 'done', line: '31 of 31 matched, none released' })
  })
  test('what it cannot do without stays, in its place', () => {
    const [note, review] = ['Write the change note', 'Ask for a review'].map((text) => stepId(start, 'R-2419', text)) as [string, string]
    expect(refused(start, 'editPlan', { run: 'R-2419', drop: review })).toBe('needed')
    expect(refused(start, 'editPlan', { run: 'R-2419', move: review, by: -1 })).toBe('needed')
    expect(refused(start, 'editPlan', { run: 'R-2419', move: note, by: 1 })).toBe('needed')
  })
  test('a paid run without letters to the guests says that none was written', () => {
    let state = run(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: false })
    state = run(state, 'decideRequest', { request: 'A-322', answer: 'approve' })
    state = run(state, 'editPlan', { run: 'R-2418', drop: stepId(state, 'R-2418', 'Write to the guests') }, 1)
    expect(get(after(state, 90), 'runs', 'R-2418')).toMatchObject({ state: 'done', line: '13 paid, €702.60, no guest was written to' })
  })
})

describe('a word to a run', () => {
  const said = (text: string, id = 'R-2419'): { done: string; back: string; plan: string[] } => {
    const { done, back, plan } = understand(get(start, 'runs', id), text)
    return { done, back, plan: plan.map((step) => `${step.state}: ${step.text}`) }
  }
  test('takes the step out that it names', () => {
    expect(said('Do not try the payment')).toMatchObject({ done: 'Took out of the plan: Try a payment on the test site' })
    expect(said('Skip the change note, please').plan).toContain('dropped: Write the change note')
  })
  test('is told where that cannot be', () => {
    expect(said('Don\'t ask for a review yet')).toMatchObject({ done: 'Kept "Ask for a review"', back: 'By itself it merges only the weekly updates.' })
    expect(said('Leave out the unit tests')).toMatchObject({ done: 'Too late to leave out "Run the unit tests"', back: 'It is done.' })
    expect(said('Do not wake Oskar')).toMatchObject({ done: 'Found no step to leave out', back: 'Still to do: "Try a payment on the test site", "Write the change note", "Ask for a review".' })
    expect(said('Stop')).toMatchObject({ done: 'Goes on' })
  })
  test('that forbids to leave something out keeps it, and brings it back', () => {
    expect(said('Do not skip the change note').plan).toEqual(planOf(start, 'R-2419'))
    expect(said('Don\'t leave the change note out')).toMatchObject({ done: 'Keeps "Write the change note"' })
    const without = run(start, 'editPlan', { run: 'R-2419', drop: stepId(start, 'R-2419', 'Write the change note') })
    expect(understand(get(without, 'runs', 'R-2419'), 'Never skip the change note').plan).toEqual(get(start, 'runs', 'R-2419').plan)
    expect(said('Don\'t forget to tell Oskar').plan).toContain('open: Don\'t forget to tell Oskar')
  })
  test('that can be read two ways changes nothing and says so', () => {
    expect(said('Do not ask for a review without a change note')).toMatchObject({ done: 'Changed nothing in the plan', plan: planOf(start, 'R-2419') })
  })
  test('is a step of its own otherwise, right after the present one', () => {
    expect(said('Keep the old names in the notes').plan.slice(4, 6)).toEqual(['doing: Run the checkout tests', 'open: Keep the old names in the notes'])
  })
  test('that asks gets an answer and changes nothing', () => {
    expect(said('How far are you?')).toEqual({ done: 'Answered', back: 'Running the checkout tests, 131 of 218. Still to do: "Try a payment on the test site", "Write the change note", "Ask for a review".', plan: planOf(start, 'R-2419') })
  })
  test('comes behind what it was told before, in the order it was said', () => {
    const two = run(run(start, 'steerRun', { run: 'R-2419', text: 'Tell Oskar' }), 'steerRun', { run: 'R-2419', text: 'Tell Priya' }, 1)
    expect(did(after(two, 140), 'R-2419').filter((step) => step.startsWith('Tell'))).toEqual(['Tell Oskar\nTell Priya', 'Tell Oskar', 'Tell Priya'])
  })
  test('that is called like a step of its plan is done in its own words, and the step itself once', () => {
    const over = after(run(start, 'editPlan', { run: 'R-2419', add: 'Ask for a review' }), 160)
    expect(over.requests.filter((request) => request.run === 'R-2419')).toHaveLength(1)
    expect(did(over, 'R-2419').slice(-2)).toEqual(['Ask for a review', 'Asked for a review'])
  })
  test('to one that waits for a person is read when it goes on, and its plan can be changed meanwhile', () => {
    const told = run(start, 'steerRun', { run: 'R-2418', text: 'Do not write to the guests' })
    expect(get(told, 'runs', 'R-2418')).toMatchObject({ state: 'yours', told: { text: 'Do not write to the guests' } })
    let on = run(told, 'setRefundLine', { request: 'A-322', line: '58213', pay: false }, 1)
    on = run(on, 'editPlan', { run: 'R-2418', add: 'Tell the quay' }, 2)
    const over = after(run(on, 'decideRequest', { request: 'A-322', answer: 'approve' }, 3), 90)
    expect(planOf(over, 'R-2418').slice(-2)).toEqual(['dropped: Write to the guests', 'done: Tell the quay'])
    expect(get(over, 'runs', 'R-2418')).toMatchObject({ state: 'done', line: '13 paid, €702.60, no guest was written to' })
  })
  test('to one that was stopped is read when it goes on; one that is over reads nothing', () => {
    const stopped = run(run(start, 'stopRun', { run: 'R-2419' }), 'steerRun', { run: 'R-2419', text: 'Skip the change note' }, 1)
    expect(get(stopped, 'runs', 'R-2419')).toMatchObject({ state: 'stopped', told: { text: 'Skip the change note' } })
    expect(planOf(after(run(stopped, 'continueRun', { run: 'R-2419' }, 2), 120), 'R-2419')).toContain('dropped: Write the change note')
    expect(refused(start, 'steerRun', { run: 'R-2416', text: 'Check once more' })).toBe('overTold')
  })
  test('that comes at once costs no test: it goes on behind the last one that had passed', () => {
    const told = run(start, 'steerRun', { run: 'R-2419', text: 'Tell Oskar', now: true }, 1)
    expect(get(told, 'runs', 'R-2419')).toMatchObject({ line: 'Reads your message', progress: { done: 131, of: 218 } })
    const lines = (state: State, nth: number): number => { const of = get(state, 'runs', 'R-2419'); return outputOf(state, of, stepsOf(state, of).filter((step) => step.asked === 'bun test checkout')[nth]!)!.filter(({ result }) => result !== undefined).length }
    const on = after(told, 9)
    expect(get(on, 'runs', 'R-2419').progress!.done).toBeGreaterThan(131)
    expect(lines(on, 0) + lines(on, 1)).toBe(get(on, 'runs', 'R-2419').progress!.done)
    // The first round breaks off at the 187th.
    expect(lines(after(told, 40), 0) + lines(after(told, 40), 1)).toBe(187)
  })
  test('is read at the end of the step and then done; the review names it', () => {
    const over = after(run(start, 'steerRun', { run: 'R-2419', text: 'Tell Oskar about the refunds' }), 140)
    expect(did(over, 'R-2419')).toContain('Tell Oskar about the refunds')
    expect(asks(over, 'R-2419').did).toEndWith('As you told it: "Tell Oskar about the refunds".')
  })
  test('two of them are both read, and each of them once', () => {
    const two = run(run(start, 'steerRun', { run: 'R-2419', text: 'Tell Oskar' }), 'steerRun', { run: 'R-2419', text: 'Skip the change note' }, 1)
    expect(get(two, 'runs', 'R-2419').told!.text).toBe('Tell Oskar\nSkip the change note')
    const read = after(run(start, 'steerRun', { run: 'R-2419', text: 'Tell Oskar' }), 40)
    expect(get(read, 'runs', 'R-2419').told).toBeNull()
    expect(get(run(read, 'steerRun', { run: 'R-2419', text: 'Skip the change note' }, 40), 'runs', 'R-2419').told!.text).toBe('Skip the change note')
    const over = after(two, 140)
    expect(planOf(over, 'R-2419')).toEqual(expect.arrayContaining(['done: Tell Oskar', 'dropped: Write the change note']))
  })
  test('that comes at once can take out the step it interrupts, and the run goes on with the next', () => {
    // At 85 seconds it tries the payment.
    const trying = after(start, 85)
    expect(get(trying, 'runs', 'R-2419').line).toBe('Trying a payment on the test site')
    const over = after(run(trying, 'steerRun', { run: 'R-2419', text: 'Skip the payment', now: true }, 85), 88)
    expect(planOf(over, 'R-2419')).toEqual(expect.arrayContaining(['dropped: Try a payment on the test site', 'doing: Write the change note']))
    expect(asks(after(over, 130), 'R-2419').lead).toBe('Three files changed. No payment was tried on the test site.')
  })
})

describe('refunds the bank sends back', () => {
  /** Only these stay in; 58213 is the one the bank refuses. */
  function paying(...stay: string[]): State {
    const { body } = get(start, 'requests', 'A-322')
    if (body.kind !== 'payments') throw new Error('no payments')
    let state = run(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: true })
    for (const { id } of body.lines) if (!stay.includes(id)) state = run(state, 'setRefundLine', { request: 'A-322', line: id, pay: false })
    return after(run(state, 'decideRequest', { request: 'A-322', answer: 'approve' }), 60)
  }
  test('the last one left out: what was paid is told, and the run ends', () => {
    const stuck = paying('58201', '58213')
    expect(asks(stuck, 'R-2418')).toMatchObject({ state: 'pending', lead: '1 is paid, €76.10. It is the last one.', due: get(start, 'requests', 'A-322').due })
    const over = after(run(stuck, 'decideRequest', { request: asks(stuck, 'R-2418').id, answer: 'leave' }, 60), 120)
    expect(get(over, 'runs', 'R-2418')).toMatchObject({ state: 'done', line: '1 paid, €76.10, all guests written to', results: 1 })
  })
  test('go on only with one of the answers: words nobody can read for certain are no yes', () => {
    const stuck = paying('58201', '58213', '58214')
    const { id } = asks(stuck, 'R-2418')
    expect(refused(stuck, 'decideRequest', { request: id, answer: '', text: 'Stop, do not pay anyone else' }, 60)).toBe('choose')
    expect(get(run(stuck, 'decideRequest', { request: id, answer: '', text: 'Leave it out' }, 60), 'requests', id).answer).toBe('Leave it out')
  })
  test('the only one left out: nothing was paid and nobody is written to', () => {
    const stuck = paying('58213')
    const over = after(run(stuck, 'decideRequest', { request: asks(stuck, 'R-2418').id, answer: 'leave' }, 60), 120)
    expect(get(over, 'runs', 'R-2418')).toMatchObject({ state: 'done', line: 'Nothing was paid', results: 0 })
    expect(did(over, 'R-2418').some((step) => step.startsWith('Wrote to'))).toBe(false)
  })
  test('asked for another account, its guest is written to, waited for and paid', () => {
    const stuck = paying('58201', '58213', '58214')
    const on = run(stuck, 'decideRequest', { request: asks(stuck, 'R-2418').id, answer: 'transfer' }, 60)
    // What was approved stays what it was, whatever becomes of one of them.
    const approved = (state: State) => { const request = get(state, 'requests', 'A-322'); return [amountOf(request), wordsOf(request, request.short)] }
    expect([stuck, on, after(on, 100), after(on, 140)].map(approved)).toEqual(Array.from({ length: 4 }, () => [15570, 'Pay 3 refunds']))
    expect(get(on, 'requests', 'A-322').body).toMatchObject({ refused: ['58213'] })
    expect(get(after(on, 140), 'requests', 'A-322').body).toMatchObject({ refused: [] })
    expect(get(after(on, 100), 'runs', 'R-2418')).toMatchObject({ state: 'waiting', line: 'Waits for the account of Erik Sand' })
    const over = after(on, 140)
    expect(get(over, 'runs', 'R-2418')).toMatchObject({ state: 'done', line: '3 paid, €155.70, all guests written to', results: 3 })
    expect(did(over, 'R-2418').slice(-4)).toEqual(['Asked Erik Sand for an account', 'Paid 1 refund', 'Wrote to 2 guests', 'Paid 58213 to the new account'])
  })
})

describe('two questions of one run', () => {
  test('a supplier who was asked answers, whichever question was answered first', () => {
    const asked = run(start, 'decideRequest', { request: 'A-317', answer: 'ask', text: 'Why?' })
    // The other one still waits: the answer is read all the same.
    const read = after(asked, 120)
    expect(did(read, 'R-2410')).toContain('Read the answer of Nordkai Marine Fuel')
    expect(get(read, 'runs', 'R-2410')).toMatchObject({ state: 'yours', results: 26 })
    const over = after(run(read, 'decideRequest', { request: 'A-318', answer: 'approve', text: '0926' }, 120), 150)
    expect(get(over, 'runs', 'R-2410')).toMatchObject({ state: 'done', results: 27 })
  })
  test('the run waits for the letter when the other question is settled meanwhile', () => {
    const both = run(run(start, 'decideRequest', { request: 'A-317', answer: 'ask', text: 'Why?' }), 'decideRequest', { request: 'A-318', answer: 'approve', text: '0926' }, 5)
    expect(get(after(both, 30), 'runs', 'R-2410')).toMatchObject({ state: 'waiting', line: 'Nordkai Marine Fuel was asked' })
    expect(get(after(both, 110), 'runs', 'R-2410')).toMatchObject({ state: 'done', results: 27 })
    const no = run(run(start, 'decideRequest', { request: 'A-317', answer: 'ask', text: 'Why?' }), 'decideRequest', { request: 'A-318', answer: 'decline', reason: 'fraud' }, 5)
    expect(get(no, 'runs', 'R-2410').state).toBe('waiting')
    expect(get(after(no, 110), 'runs', 'R-2410')).toMatchObject({ state: 'done', results: 26 })
  })
})

test('a review that asked for changes comes back with other files, once; after that it says there was nothing', () => {
  const files = (request: Request) => (request.body.kind === 'review' ? request.body.files : [])
  const again = after(run(start, 'decideRequest', { request: 'A-320', answer: 'changes', text: 'Name the test after the ticket' }), 30)
  const second_ = asks(again, 'R-2413')
  expect(files(second_)).not.toEqual(files(get(start, 'requests', 'A-320')))
  expect(second_.lead).toBe('You wrote: "Name the test after the ticket". The tests are named after ticket 1182 now, and two more months are tested.')
  expect(get(again, 'runs', 'R-2413').files.map(({ added }) => added)).not.toEqual(get(start, 'runs', 'R-2413').files.map(({ added }) => added))
  const third = after(run(again, 'decideRequest', { request: second_.id, answer: 'changes', text: 'Shorter' }, 30), 60)
  expect(asks(third, 'R-2413').lead).toBe('You wrote: "Shorter". It found nothing more to change for that.')
})

describe('a limit', () => {
  const limited = run(start, 'setLimit', { agent: 'site', perRun: 200 })
  const over = after(limited, 60)
  const question = asks(over, 'R-2419')
  const runOf = (state: State): Run => get(state, 'runs', 'R-2419')
  test('stops the run that goes over it, and asks', () => {
    expect(runOf(over)).toMatchObject({ state: 'yours', line: 'Over its limit, waits for you', limit: 'asked' })
    expect(question).toMatchObject({ state: 'pending', lead: 'It has cost €2.14, its limit is €2.00.', body: { limit: 'perRun' } })
    // It rests until somebody has answered.
    expect(runOf(after(over, 400))).toEqual(runOf(over))
  })
  test('with a yes it goes on to its end, without being asked again', () => {
    const on = after(run(over, 'decideRequest', { request: question.id, answer: 'on' }, 100), 300)
    expect(runOf(on)).toMatchObject({ state: 'yours', line: 'Tested, waits for a review' })
  })
  test('with a no it is stopped, and can still go on later', () => {
    const stopped = run(over, 'decideRequest', { request: question.id, answer: 'stop' }, 100)
    expect(runOf(stopped)).toMatchObject({ state: 'stopped', line: 'Stopped at its limit' })
    expect(canContinue(stopped, runOf(stopped))).toBe(true)
    expect(runOf(after(run(stopped, 'continueRun', { run: 'R-2419' }, 200), 400))).toMatchObject({ line: 'Tested, waits for a review' })
  })
  test('goes over it with a yes only, not with words', () => {
    expect(refused(over, 'decideRequest', { request: question.id, answer: '', text: 'Better not' }, 100)).toBe('choose')
  })
  test('counts no time in which the fleet rested', () => {
    const minutes = run(start, 'setLimit', { agent: 'site', minutes: 25 })
    const rested = run(run(minutes, 'pauseFleet', {}, 1), 'resumeFleet', {}, 3600)
    expect(runOf(after(rested, 3640))).toMatchObject({ state: 'working' })
    expect(runOf(after(minutes, 90)).limit).toBe('asked')
  })
  test('counts no words to a run and no thoughts about them', () => {
    let state = run(start, 'setLimit', { agent: 'site', sameStep: 2 })
    for (let word = 0; word < 4; word++) state = run(state, 'steerRun', { run: 'R-2419', text: `How far are you, ${word}?` }, word)
    expect(runOf(after(state, 200))).toMatchObject({ line: 'Tested, waits for a review' })
  })
  test('counts the same step', () => {
    const twice = after(run(start, 'setLimit', { agent: 'site', sameStep: 1 }), 60)
    expect(asks(twice, 'R-2419').lead).toBe('It has begun "Running the checkout tests" 2 times, its limit is 1.')
  })
})

test('the time a run stood still is not the time of the step it stood in', () => {
  const [step] = start.steps.filter((each) => each.run === 'R-2419' && each.state === 'running')
  const on = run(run(start, 'stopRun', { run: 'R-2419' }, 1), 'continueRun', { run: 'R-2419' }, 3601)
  const alone = get(after(start, 40), 'steps', step!.id)
  expect(alone.seconds).toBeGreaterThan(0)
  expect(get(after(on, 3640), 'steps', step!.id).seconds).toBe(alone.seconds)
  const rested = run(run(start, 'pauseFleet', {}, 1), 'resumeFleet', {}, 3601)
  expect(get(after(rested, 3640), 'steps', step!.id).seconds).toBe(alone.seconds)
})

test('without its changes a stopped run has nothing to go on with, and says so', () => {
  const stopped = run(start, 'stopRun', { run: 'R-2419' })
  expect(canContinue(stopped, get(stopped, 'runs', 'R-2419'))).toBe(true)
  const gone = run(stopped, 'discardChanges', { run: 'R-2419' })
  expect(canContinue(gone, get(gone, 'runs', 'R-2419'))).toBe(false)
  expect(refused(gone, 'continueRun', { run: 'R-2419' })).toBe('nothingLeft')
  expect(refused(start, 'continueRun', { run: 'R-2334' })).toBe('nothingLeft')
})

describe('trying again', () => {
  test('from a test that failed: it passes, for its cause is gone since', () => {
    const failed = start.steps.find((step) => step.run === 'R-2334' && step.state === 'failed')!
    const state = run(start, 'retryFrom', { run: 'R-2334', step: failed.id })
    const fresh = state.runs.at(-1)!
    expect(stepsOf(state, fresh)[0]).toMatchObject({ doing: failed.doing, asked: failed.asked, state: 'running' })
    const over = after(state, 60)
    expect(stepsOf(over, find(over, 'runs', fresh.id)!)[0]).toMatchObject({ done: 'Ran the checkout tests', state: 'done', back: '54 of 54 passed.' })
    expect(get(over, 'runs', fresh.id).state).toBe('done')
  })
  test('from a step that went well is no way: nothing of it would be solved', () => {
    const well = start.steps.find((step) => step.run === 'R-2334' && step.state === 'done')!
    expect(refused(start, 'retryFrom', { run: 'R-2334', step: well.id })).toBe('wentWell')
  })
  test('from a scan that is cut: it is still cut, and the run has failed', () => {
    const failed = start.steps.find((step) => step.run === 'R-2417' && step.state === 'failed')!
    const state = run(start, 'retryFrom', { run: 'R-2417', step: failed.id })
    expect(after(state, 60).runs.at(-1)).toMatchObject({ state: 'failed', line: 'Failed again: Could not read the scan of TN 4471, three tries' })
  })
})
