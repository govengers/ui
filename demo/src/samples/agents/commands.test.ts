// What a person can do: what it changes, when it is refused and why, and that all of it can be taken back.
import { describe, expect, test } from 'bun:test'
import { commands, perform, type CommandName, type InputOf, type TakeBack } from './commands'
import { effectOfPause } from './commands/fleet'
import { askFirst, lookFirst, payAlone, payAny } from './data/people'
import { startState } from './data/start'
import { requests } from './data/requests'
import type { Moment, RefundLine, State } from './model'
import { advance } from './play/advance'
import { costsOf } from './rules/costs'
import { amountOf, deskOf } from './rules/desk'
import { stepsOn } from './rules/caseSteps'
import { kept } from './rules/fares'
import { glanceOf } from './rules/fleet'
import { workedIn } from './rules/limits'
import { nextRun } from './rules/schedule'
import { get } from './rules/tables'
import { changesOf } from './rules/changes'
import { compare, lastBeside, liveResult, overpaidIn, setupOf, suggestionFor, verdictOf, wasDraft, workingOf } from './rules/tests'
import { verdictKey } from './rules/verdict'
import { hour, nov, opening, second } from './rules/time'
import { titleOf } from './rules/words'
import { entriesOf } from './run/entries'

const start = startState(opening)
function run<Name extends CommandName>(state: State, name: Name, input: InputOf<Name>, at: Moment = opening): { state: State; undo: TakeBack; said?: string | undefined } {
  const outcome = perform(commands[name] as never, state, input, at)
  if ('refused' in outcome) throw new Error(`${name}: ${outcome.refused.key}`)
  return { ...outcome, said: outcome.said?.key }
}
function refused<Name extends CommandName>(state: State, name: Name, input: InputOf<Name>, at: Moment = opening): unknown {
  const outcome = perform(commands[name] as never, state, input, at)
  return 'refused' in outcome ? outcome.refused : null
}
const wait = (state: State, seconds: number): State => advance(state, opening + seconds * second)

describe('paying refunds', () => {
  const paymentsOf = (state: State): RefundLine[] => {
    const { body } = get(state, 'requests', 'A-322')
    return body.kind === 'payments' ? body.lines : []
  }
  const left = run(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: false }).state

  test('is refused until somebody has decided about the unsure booking, and names it', () => {
    expect(refused(start, 'decideRequest', { request: 'A-322', answer: 'approve' })).toEqual({ key: 'agents.refused.line', params: { booking: '58213' }, at: '58213' })
  })

  test('leaves the guest out who travelled: 13 refunds, 702.60', () => {
    expect(amountOf(get(left, 'requests', 'A-322'))).toBe(70260)
    expect(deskOf(left, opening).yours[0]!.title).toBe('Pay 13 refunds')
  })

  test('waits ten seconds, then pays one after the other and writes to the guests', () => {
    const { state } = run(left, 'decideRequest', { request: 'A-322', answer: 'approve' })
    expect(deskOf(state, opening).yours.map((row) => row.id)).not.toContain('A-322')
    expect(deskOf(state, opening).working.map((row) => row.id)).toContain('R-2418')
    expect(get(wait(state, 9), 'runs', 'R-2418').line).toBe('Waits 10 seconds before the first payment')
    expect(get(wait(state, 18), 'runs', 'R-2418')).toMatchObject({ line: 'Paying refunds', progress: { done: 5, of: 13 } })
    const end = wait(state, 60)
    expect(get(end, 'runs', 'R-2418')).toMatchObject({ state: 'done', line: '13 paid, €702.60, all guests written to', results: 13 })
    expect(costsOf(end, opening).agents.find((each) => each.agent.id === 'refunds')).toMatchObject({ results: 75 })
    // Stopped in the middle, what has been paid counts.
    expect(get(run(wait(state, 15), 'stopRun', { run: 'R-2418' }, opening + 15 * second).state, 'runs', 'R-2418')).toMatchObject({ state: 'stopped', results: 3 })
    expect(get(end, 'agents', 'refunds').tools.find((tool) => tool.id === 'pay')!.asked).toEqual({ approved: 41, changed: 7, declined: 2 })
  })

  test('can be taken back for ten seconds, not once money has left', () => {
    const { state, undo } = run(left, 'decideRequest', { request: 'A-322', answer: 'approve' })
    // Other runs have gone on meanwhile; only this one goes back.
    const back = undo(wait(state, 9))!
    expect(get(back, 'requests', 'A-322').state).toBe('pending')
    expect(get(back, 'runs', 'R-2418').state).toBe('yours')
    expect(get(back, 'runs', 'R-2423').state).toBe('done')
    expect(undo(wait(state, 11))).toBeUndefined()
  })

  test('is a yes to the bookings that were ticked then, also when it is done again after an undo', () => {
    const lines = kept(paymentsOf(left)).map(({ id }) => id)
    const input = { request: 'A-322', answer: 'approve', lines }
    const { state, undo } = run(left, 'decideRequest', input)
    const other = run(run(undo(state)!, 'setRefundLine', { request: 'A-322', line: '58214', pay: false }).state, 'setRefundLine', { request: 'A-322', line: '58213', pay: true }).state
    expect(kept(paymentsOf(other))).toHaveLength(lines.length)
    expect(refused(other, 'decideRequest', input)).toEqual({ key: 'agents.refused.otherLines' })
  })
  test('the fleet reads the number of the Desk', () => {
    expect(get(left, 'runs', 'R-2418').line).toBe('Waits for your yes to 13 refunds')
  })

  test('stops in the middle, keeps what is paid, and goes on', () => {
    const paying = wait(run(left, 'decideRequest', { request: 'A-322', answer: 'approve' }).state, 18)
    const stopped = run(paying, 'stopRun', { run: 'R-2418' }, opening + 18 * second).state
    expect(get(wait(stopped, 120), 'runs', 'R-2418')).toMatchObject({ state: 'stopped', progress: { done: 5, of: 13 } })
    const on = run(wait(stopped, 120), 'continueRun', { run: 'R-2418' }, opening + 120 * second).state
    expect(get(wait(on, 123), 'runs', 'R-2418').progress).toEqual({ done: 6, of: 13 })
    expect(get(wait(on, 180), 'runs', 'R-2418').state).toBe('done')
  })
})

describe('the other requests', () => {
  test('a new bank account needs the digits somebody read out', () => {
    expect(refused(start, 'decideRequest', { request: 'A-318', answer: 'approve' })).toMatchObject({ key: 'agents.refused.digits', at: 'digits' })
    expect(refused(start, 'decideRequest', { request: 'A-318', answer: 'approve', text: '4417' })).toMatchObject({ key: 'agents.refused.digitsWrong' })
    expect(get(run(start, 'decideRequest', { request: 'A-318', answer: 'approve', text: '0926' }).state, 'requests', 'A-318').state).toBe('approved')
  })
  test('who was called and knows nothing about it has the last word: no digits make the new account right', () => {
    const { state } = run(start, 'callSupplier', { request: 'A-318' })
    expect(refused(state, 'callSupplier', { request: 'A-318' })).toMatchObject({ key: 'agents.refused.calling' })
    const heard = wait(state, 5)
    expect(heard.entries.at(-1)).toMatchObject({ by: 'maren', run: 'R-2410', text: 'Heard from Jens Brandt: "We have not changed our bank. That letter is not from us."' })
    expect(refused(heard, 'callSupplier', { request: 'A-318' })).toMatchObject({ key: 'agents.refused.called' })
    expect(refused(heard, 'decideRequest', { request: 'A-318', answer: 'approve', text: '0926' })).toMatchObject({ key: 'agents.refused.notTheirs' })
    expect(get(run(heard, 'decideRequest', { request: 'A-318', answer: 'decline', reason: 'notTheirs' }).state, 'requests', 'A-318').state).toBe('declined')
  })
  test('a run with two requests waits until both are answered', () => {
    const one = run(start, 'decideRequest', { request: 'A-317', answer: 'approve' }).state
    expect(get(one, 'runs', 'R-2410')).toMatchObject({ state: 'yours', line: 'Waits 10 seconds, then releases €18,423.00, 1 still waits for you', results: 25 })
    // Counted once it has happened, not with the yes.
    expect(get(wait(one, 15), 'runs', 'R-2410')).toMatchObject({ state: 'yours', line: '26 matched and released, 1 still waits for you', results: 26 })
    // A no to the other one does not end what the yes has begun.
    const no = run(one, 'decideRequest', { request: 'A-318', answer: 'decline', reason: 'later' }, opening + 4 * second).state
    expect(get(no, 'runs', 'R-2410')).toMatchObject({ state: 'working', line: 'Waits 10 seconds, then releases €18,423.00' })
    expect(get(wait(no, 30), 'runs', 'R-2410')).toMatchObject({ state: 'done', line: '26 matched and released', results: 26 })
    const both = run(one, 'decideRequest', { request: 'A-318', answer: 'approve', text: '0926' }).state
    expect(get(both, 'runs', 'R-2410').state).toBe('working')
    expect(get(wait(both, 30), 'runs', 'R-2410')).toMatchObject({ state: 'done', results: 27 })
  })
  test('a no to the last question leaves what the run has done, whichever of the two is answered first', () => {
    const no = (state: State, at: number): State => run(state, 'decideRequest', { request: 'A-318', answer: 'decline', reason: 'notTheirs' }, opening + at * second).state
    const yes = wait(run(start, 'decideRequest', { request: 'A-317', answer: 'approve' }).state, 30)
    const over = get(no(yes, 31), 'runs', 'R-2410')
    expect(over).toMatchObject({ state: 'done', line: '26 matched and released, the old account stays', results: 26 })
    expect(over.plan.every((step) => step.state === 'done')).toBe(true)
    expect(get(wait(run(no(start, 0), 'decideRequest', { request: 'A-317', answer: 'approve' }).state, 30), 'runs', 'R-2410')).toMatchObject({ state: 'done', results: 26 })
  })
  test('the trailer that stays holds up no other: the quay hears of all twelve', () => {
    const { state } = run(start, 'decideRequest', { request: 'A-321', answer: 'decline', reason: 'tooLate' })
    expect(get(state, 'requests', 'A-321').state).toBe('declined')
    expect(get(state, 'runs', 'R-2417').state).toBe('working')
    const over = wait(state, 30)
    expect(get(over, 'runs', 'R-2417')).toMatchObject({ state: 'done', line: '11 complete, TN 4471 stays on the quay', results: 11 })
    expect(over.steps.filter((step) => step.run === 'R-2417').at(-1)!.done).toBe('Told the quay that TN 4471 stays here')
  })
  test('a no needs a reason and ends the run', () => {
    expect(refused(start, 'decideRequest', { request: 'A-320', answer: 'decline' })).toMatchObject({ key: 'agents.refused.reason' })
    const { state } = run(start, 'decideRequest', { request: 'A-320', answer: 'decline', reason: 'later' })
    expect(get(state, 'runs', 'R-2413')).toMatchObject({ state: 'declined', line: 'Declined, nothing was merged' })
    expect(get(state, 'requests', 'A-320')).toMatchObject({ state: 'declined', reason: 'later', decidedBy: 'maren' })
  })
  test('a haulier is asked, answers, and the run ends by itself', () => {
    const { state } = run(start, 'decideRequest', { request: 'A-321', answer: 'mail', text: 'Good morning' })
    expect(get(state, 'runs', 'R-2417')).toMatchObject({ state: 'waiting', line: 'Waits for Lindqvist Haulage' })
    expect(get(wait(state, 90), 'runs', 'R-2417')).toMatchObject({ state: 'done', line: 'All 12 complete', results: 12 })
  })
  test('a review that asks for changes comes back', () => {
    const { state } = run(start, 'decideRequest', { request: 'A-320', answer: 'changes', text: 'Name the test after the ticket' })
    expect(get(state, 'runs', 'R-2413').state).toBe('working')
    expect(deskOf(wait(state, 25), opening).yours.map((row) => row.run.id)).toContain('R-2413')
  })
  test('an answer that is typed is the one it names; one of its own is quoted, not guessed', () => {
    const line = (text: string): string => get(wait(run(start, 'decideRequest', { request: 'A-319', answer: '', text }).state, 30), 'runs', 'R-2411').line
    expect(line('leave it out.')).toBe('Draft with 41 sailings is ready for printing')
    expect(line('Run it at 21:30')).toBe('Draft is ready for printing, the 22:40 as you wrote: "Run it at 21:30"')
  })
  test('a new scan has a name and something in it', () => {
    expect(refused(start, 'decideRequest', { request: 'A-321', answer: 'upload', text: '' })).toEqual({ key: 'agents.refused.emptyFile' })
    const { state } = run(start, 'decideRequest', { request: 'A-321', answer: 'upload', text: 'tn4471.pdf' })
    expect(state.entries.at(-1)!.text).toBe('Gave it a new scan of TN 4471: tn4471.pdf')
  })
  test('what is decided cannot be decided again', () => {
    const { state } = run(start, 'decideRequest', { request: 'A-319', answer: 'earlier' })
    expect(refused(state, 'decideRequest', { request: 'A-319', answer: 'keep' })).toEqual({ key: 'agents.refused.decided', params: { name: 'Maren Toft' } })
  })
  test('every kind of request can be accepted and declined', () => {
    const answers: Record<string, InputOf<'decideRequest'>> = { 'A-317': { request: 'A-317', answer: 'ask', text: 'Why?' }, 'A-318': { request: 'A-318', answer: 'approve', text: '0926' }, 'A-319': { request: 'A-319', answer: 'other', text: 'Run it at 21:30' }, 'A-320': { request: 'A-320', answer: 'approve' }, 'A-321': { request: 'A-321', answer: 'upload', text: 'tn4471.pdf' } }
    for (const { id } of requests) {
      if (answers[id]) expect(get(run(start, 'decideRequest', answers[id]).state, 'requests', id).state).not.toBe('pending')
      expect(get(run(start, 'decideRequest', { request: id, answer: 'decline', reason: 'other' }).state, 'requests', id).state).toBe('declined')
    }
  })
})

describe('steering a run', () => {
  test('a message waits for the end of the step, or cuts it off', () => {
    const { state } = run(start, 'steerRun', { run: 'R-2419', text: 'Keep the old names in the notes' })
    expect(get(state, 'runs', 'R-2419').told?.text).toBe('Keep the old names in the notes')
    expect(run(state, 'takeBackMessage', { run: 'R-2419' }).state.cues).toHaveLength(start.cues.length)
    const cut = run(start, 'steerRun', { run: 'R-2419', text: 'Wait', now: true }).state
    expect(cut.steps.filter((step) => step.run === 'R-2419').at(-1)).toMatchObject({ state: 'stopped', done: 'Ran the checkout tests: interrupted at 131 of 218' })
    expect(refused(start, 'steerRun', { run: 'R-2414', text: 'Too late' })).toMatchObject({ key: 'agents.refused.overTold' })
  })
  test('it is read when the step ends, and an interrupted step is taken up again', () => {
    const kinds = (state: State): string[] => state.steps.filter((step) => step.run === 'R-2419').slice(5).map((step) => `${step.kind}: ${step.state === 'running' ? step.doing : step.done}`)
    const patient = advance(run(start, 'steerRun', { run: 'R-2419', text: 'Keep the old names' }).state, opening + 30_000)
    expect(kinds(patient)).toEqual(['message: Keep the old names', 'thought: Put into the plan: Keep the old names', 'action: Changing refund.ts'])
    expect(get(patient, 'runs', 'R-2419').told).toBeNull()
    const cut = advance(run(start, 'steerRun', { run: 'R-2419', text: 'How far are you?', now: true }).state, opening + 6_000)
    expect(kinds(cut)).toEqual(['message: How far are you?', 'thought: Answered', 'action: Running the checkout tests'])
    expect(get(cut, 'runs', 'R-2419')).toMatchObject({ line: 'Running the checkout tests', told: null })
  })
  test('only what has not begun can be changed in the plan', () => {
    const steps = get(start, 'runs', 'R-2419').plan
    expect(refused(start, 'editPlan', { run: 'R-2419', drop: steps[4]!.id })).toMatchObject({ key: 'agents.refused.begun' })
    expect(get(run(start, 'editPlan', { run: 'R-2419', drop: steps[6]!.id }).state, 'runs', 'R-2419').plan[6]!.state).toBe('dropped')
    expect(get(run(start, 'editPlan', { run: 'R-2419', move: steps[6]!.id, by: -1 }).state, 'runs', 'R-2419').plan.map((step) => step.id)).toEqual([0, 1, 2, 3, 4, 6, 5, 7].map((at) => steps[at]!.id))
  })
  test('a new task runs through its plan and ends', () => {
    const { state } = run(start, 'startTask', { agent: 'handbook', text: 'Who may board without a ticket?' })
    expect(deskOf(state, opening).working.at(-1)!.id).toBe('R-2424')
    const over = wait(state, 120)
    expect(get(over, 'runs', 'R-2424')).toMatchObject({ state: 'done', line: 'Answered Maren Toft', results: 1 })
    expect(over.steps.filter((step) => step.run === 'R-2424').map(({ done, back }) => [done, back.slice(0, 48)])).toEqual([['Read the task', ''], ['Looked for what it asks', 'Read the operations manual, 2.1.'], ['Answered Maren Toft', 'Children under four, guide dogs and the crews of']])
    expect(refused(start, 'startTask', { agent: 'reviews', text: 'Sum up' })).toMatchObject({ key: 'agents.refused.paused' })
  })
  test('a task brings no refund and no change: what it knows is said, and that it found nothing', () => {
    const task = (agent: string, text: string) => { const over = wait(run(start, 'startTask', { agent, text }).state, 120); return { ...get(over, 'runs', 'R-2424'), said: over.steps.filter((step) => step.run === 'R-2424').at(-1)!.back } }
    expect(task('refunds', 'List unpaid bookings')).toMatchObject({ state: 'done', line: 'Found nothing about it', results: 0, said: 'Nothing I read says how. Tell me more in a conversation, or ask whoever looks after me.' })
    expect(task('refunds', 'Why does Erik Sand get nothing?')).toMatchObject({ line: 'Answered Maren Toft', results: 0 })
    // The booking system is busy until 09:46: it says how far it got.
    expect(task('timetable', 'Is there enough room on Saturday?').said).toStartWith('The two ships of the')
  })
  test('a long task is named by its first words, and stands in full under the first step', () => {
    const text = 'Rebook every guest with a wheelchair or a companion ticket from the cancelled 15:10 to Tarnholm onto the 17:40\nTell the crew in Veddo.'
    const { state } = run(start, 'startTask', { agent: 'site', text })
    expect(get(state, 'runs', 'R-2424').title).toBe('Rebook every guest with a wheelchair or a companion ticket from the cancelled 15:10 to…')
    expect(state.steps.find((step) => step.run === 'R-2424')).toMatchObject({ doing: 'Reading the task', done: 'Read the task', back: text })
    const texts = { told: '', line: () => '', of: () => '', tests: () => '', lines: () => '', whole: '', changed: '', lastSeen: undefined }
    expect(entriesOf(state, get(state, 'runs', 'R-2424'), texts).map((entry) => entry.what)).toEqual(['started it', 'Reading the task'])
    expect(titleOf('Sum up', 90)).toBe('Sum up')
    expect(titleOf('x'.repeat(100), 90)).toBe(`${'x'.repeat(90)}…`)
  })
})

test('a line of the history that was taken back leaves no number that is given twice', () => {
  const first = perform(commands.skipOnce, start, { schedule: 'S-4', at: nov(19, '15:10') }, opening)
  if ('refused' in first) throw new Error('refused')
  const second = run(first.state, 'skipOnce', { schedule: 'S-2', at: nov(19, '20:00') }).state
  const third = run(first.undo(second)!, 'skipOnce', { schedule: 'S-1', at: nov(20, '09:30') }).state
  expect(new Set(third.entries.map(({ id }) => id)).size).toBe(third.entries.length)
})

describe('the fleet', () => {
  test('a pause says what it does, holds everything, and nothing is lost', () => {
    const { runs, planned } = effectOfPause(start, opening)
    expect([runs, planned.length, planned[0]!.schedule.id]).toEqual([5, 5, 'S-4'])
    const paused = run(start, 'pauseFleet', {}).state
    // Of the agents, not of a colleague who answers a request meanwhile.
    const agents = (state: State) => state.runs.filter(({ id }) => id !== 'R-2410')
    expect(agents(advance(paused, opening + 600 * second))).toEqual(agents(start))
    const on = run(paused, 'resumeFleet', {}, opening + 60 * second).state
    expect(get(wait(on, 64), 'runs', 'R-2423').state).toBe('working')
    expect(get(wait(on, 65), 'runs', 'R-2423').state).toBe('done')
  })
  test('a run that rested by itself rests no longer because the fleet did', () => {
    const paying = run(run(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: false }).state, 'decideRequest', { request: 'A-322', answer: 'approve' }).state
    /** The first payment comes ten seconds after the yes, plus every second in which it could not. */
    const first = (state: State): Moment => state.cues.find((cue) => cue.run === 'R-2418')!.at
    const at = (seconds: number): Moment => opening + seconds * second
    // Stopped at 2, the fleet rests from 5 to 20, it goes on at 30.
    const before = run(run(run(run(paying, 'stopRun', { run: 'R-2418' }, at(2)).state, 'pauseFleet', {}, at(5)).state, 'resumeFleet', {}, at(20)).state, 'continueRun', { run: 'R-2418' }, at(30)).state
    expect(first(before)).toBe(at(10 + 28))
    // The fleet rests from 2 to 20, it is stopped at 5 and goes on at 30.
    const during = run(run(run(run(paying, 'pauseFleet', {}, at(2)).state, 'stopRun', { run: 'R-2418' }, at(5)).state, 'resumeFleet', {}, at(20)).state, 'continueRun', { run: 'R-2418' }, at(30)).state
    expect(first(during)).toBe(at(10 + 28))
    // Stopped at 2, the fleet rests from 5 to 20, it is let go on at 10 and rests with the fleet until 20.
    const within = run(run(run(run(paying, 'stopRun', { run: 'R-2418' }, at(2)).state, 'pauseFleet', {}, at(5)).state, 'continueRun', { run: 'R-2418' }, at(10)).state, 'resumeFleet', {}, at(20)).state
    expect(first(within)).toBe(at(10 + 18))
  })
  test('a pause that is taken back was no work, as one that is ended', () => {
    const [from, to] = [opening + 5 * second, opening + 125 * second]
    const paused = run(start, 'pauseFleet', {}, from)
    const [back, on] = [paused.undo(advance(paused.state, to), to)!, run(advance(paused.state, to), 'resumeFleet', {}, to).state]
    for (const id of ['R-2419', 'R-2420', 'R-2423']) expect(workedIn(get(back, 'runs', id), to)).toBe(workedIn(get(on, 'runs', id), to))
    expect(back.steps).toEqual(on.steps)
    expect(back.cues).toEqual(on.cues)
  })
  test('a watch whose hour is changed while it watches gets no second one beside it', () => {
    const at = nov(19, '20:01')
    const moved = run(advance(start, at), 'updateSchedule', { schedule: 'S-2', rule: { every: 'day', days: [], times: ['21:00'] } }, at).state
    const watches = (state: State) => state.runs.filter((each) => each.agent === 'night' && each.state === 'working')
    const later = advance(moved, nov(19, '21:05'))
    expect(watches(later).map(({ startedAt }) => startedAt)).toEqual([nov(19, '20:00')])
    expect(later.entries.at(-1)!.text).toBe('Left out, the one before was still at work: Watch the booking site')
    expect(watches(advance(moved, nov(20, '21:05'))).map(({ startedAt }) => startedAt)).toEqual([nov(20, '21:00')])
  })
  test('a run that was left out cannot be brought back once its time has passed', () => {
    const from = nov(19, '15:10')
    const { state, undo } = run(start, 'skipOnce', { schedule: 'S-4', at: from })
    expect(undo(advance(state, from - second), from - second)).toBeDefined()
    expect(undo(advance(state, from + second), from + second)).toBeUndefined()
  })
  test('a planned run is left out, moved once, or moved for good', () => {
    const at = nov(24, '02:00')
    expect(get(run(start, 'skipOnce', { schedule: 'S-3', at }).state, 'schedules', 'S-3').skipped).toEqual([at])
    expect(run(start, 'moveRun', { schedule: 'S-3', from: at, to: nov(24, '21:00') }).said).toBe('agents.said.movedOverlap')
    expect(get(run(start, 'moveRun', { schedule: 'S-3', from: at, to: nov(25, '13:00'), always: true }).state, 'schedules', 'S-3').rule).toEqual({ every: 'week', days: [3, 4], times: ['13:00'] })
    expect(refused(start, 'moveRun', { schedule: 'S-3', from: at, to: opening - 1 })).toMatchObject({ key: 'agents.refused.past' })
  })
  test('from now on at another time: what was changed by hand on other days stays changed', () => {
    let state = run(start, 'skipOnce', { schedule: 'S-3', at: nov(26, '02:00') }).state
    state = run(state, 'moveRun', { schedule: 'S-3', from: nov(24, '02:00') + 14 * 24 * hour, to: nov(24, '05:00') + 14 * 24 * hour }).state
    state = run(state, 'moveRun', { schedule: 'S-3', from: nov(24, '02:00'), to: nov(24, '21:00'), always: true }).state
    const { rule, skipped, moved } = get(state, 'schedules', 'S-3')
    expect(rule).toEqual({ every: 'week', days: [2, 4], times: ['21:00'] })
    expect(skipped).toEqual([nov(26, '21:00')])
    expect(moved).toEqual([{ from: nov(24, '21:00') + 14 * 24 * hour, to: nov(24, '05:00') + 14 * 24 * hour }])
    expect(run(start, 'moveRun', { schedule: 'S-7', from: nov(31, '04:00'), to: nov(33, '05:00'), always: true }).state.schedules.find(({ id }) => id === 'S-7')!.rule).toEqual({ every: 'month', days: [3], times: ['05:00'] })
  })
  test('a rule that comes every third year has its next run too', () => {
    const { state } = run(start, 'updateSchedule', { schedule: 'S-7', rule: { every: 'year', interval: 3, month: 3, days: [1], times: ['08:00'], from: '2026-03-01' } })
    expect(nextRun(get(state, 'schedules', 'S-7'), opening)!.at).toBe(new Date(2029, 2, 1, 8).getTime())
    expect(state.cues.some(({ given }) => given['schedule'] === 'S-7')).toBe(true)
  })
  test('what somebody has started by hand is not started twice', () => {
    const once = run(start, 'runNow', { schedule: 'S-4' }).state
    expect(refused(once, 'runNow', { schedule: 'S-4' })).toEqual({ key: 'agents.refused.atWork', params: { run: 'R-2424' } })
    // At 09:30 the rule has begun the same.
    expect(refused(start, 'runNow', { schedule: 'S-1' })).toMatchObject({ key: 'agents.refused.atWork' })
    expect(run(wait(once, 60), 'runNow', { schedule: 'S-4' }, opening + 60 * second).said).toBe('agents.said.started')
  })
  test('two watches that relieve each other cover a night, whoever is longer', () => {
    const [watch] = start.schedules.filter((each) => each.watch)
    const night = (times: [string, number][]): State => ({ ...start, schedules: times.map(([time, minutes], at) => ({ ...watch!, id: `S-${20 + at}`, minutes, rule: { every: 'day', days: [], times: [time] } })) })
    const covered = glanceOf(night([['20:00', 360], ['01:00', 300]]), opening).tonight!
    expect(covered.gap).toBeUndefined()
    expect(covered.watched).toEqual({ from: nov(19, '20:00'), to: nov(20, '06:00') })
    expect(glanceOf(night([['20:00', 240], ['01:00', 300]]), opening).tonight!.gap).toEqual({ from: nov(20, '00:00'), to: nov(20, '01:00') })
  })
  test('what is decided in a pause waits its ten seconds after it, and what had stopped is not held twice', () => {
    const at = (seconds: number): Moment => opening + seconds * second
    const paused = run(start, 'pauseFleet', {}).state
    const decided = run(advance(paused, at(60)), 'decideRequest', { request: 'A-320', answer: 'approve' }, at(60)).state
    const on = run(advance(decided, at(100)), 'resumeFleet', {}, at(100)).state
    expect(get(advance(on, at(109)), 'runs', 'R-2413').line).toBe('Waits 10 seconds, then merges')
    expect(get(advance(on, at(110)), 'runs', 'R-2413').line).toBe('Merging the change')
    // Stopped before the pause, let go on after it: as if only the stop had been.
    const stopped = run(start, 'stopRun', { run: 'R-2419' }).state
    const both = run(run(run(stopped, 'pauseFleet', {}, at(10)).state, 'resumeFleet', {}, at(40)).state, 'continueRun', { run: 'R-2419' }, at(60)).state
    const one = run(stopped, 'continueRun', { run: 'R-2419' }, at(60)).state
    const cuesOf = (state: State): Moment[] => state.cues.filter((cue) => cue.run === 'R-2419').map((cue) => cue.at)
    expect(cuesOf(both)).toEqual(cuesOf(one))
  })
  test('left out by the month, the rule goes on with the month after', () => {
    const first = nov(1 + 30, '04:00')
    const state = run(start, 'skipOnce', { schedule: 'S-7', at: first }).state
    expect(state.cues.find(({ given }) => given['schedule'] === 'S-7')!.at).toBe(new Date(2027, 0, 1, 4).getTime())
    expect(nextRun(get(state, 'schedules', 'S-7'), opening)!.at).toBe(new Date(2027, 0, 1, 4).getTime())
  })
  test('what has begun is no plan any more: it cannot be moved or left out', () => {
    const at = nov(19, '15:10')
    const begun = advance(start, at + 60 * second)
    expect(refused(begun, 'moveRun', { schedule: 'S-4', from: at, to: nov(19, '17:00') }, at + 60 * second)).toMatchObject({ key: 'agents.refused.started' })
    expect(refused(begun, 'skipOnce', { schedule: 'S-4', at }, at + 60 * second)).toMatchObject({ key: 'agents.refused.started' })
  })
  test('two runs of one rule are never put on one time, where one of them would be lost', () => {
    expect(refused(start, 'moveRun', { schedule: 'S-4', from: nov(20, '06:20'), to: nov(20, '08:40') })).toMatchObject({ key: 'agents.refused.occupied', at: 'time' })
    // Nor on the way back to where one of them stood.
    const at = nov(19, '15:10')
    const away = run(run(start, 'moveRun', { schedule: 'S-4', from: at, to: nov(19, '17:00') }).state, 'moveRun', { schedule: 'S-4', from: nov(20, '06:20'), to: at }).state
    expect(refused(away, 'moveRun', { schedule: 'S-4', from: at, to: at })).toMatchObject({ key: 'agents.refused.occupied' })
    const left = run(run(start, 'skipOnce', { schedule: 'S-4', at }).state, 'moveRun', { schedule: 'S-4', from: nov(20, '06:20'), to: at }).state
    expect(refused(left, 'skipOnce', { schedule: 'S-4', at, skip: false })).toMatchObject({ key: 'agents.refused.occupied' })
  })
  test('the pause counts what is planned as it stands, not as the rule says', () => {
    const at = nov(19, '15:10')
    const later = run(start, 'moveRun', { schedule: 'S-4', from: at, to: nov(21, '15:00') }).state
    expect(effectOfPause(later, opening).planned).toHaveLength(4)
    expect(effectOfPause(run(start, 'pauseAgent', { agent: 'night', paused: true }).state, opening).planned).toHaveLength(4)
  })
  test('a watch that is at work watches on when its rule is turned off', () => {
    const at = nov(19, '21:00')
    const off = run(advance(start, at), 'updateSchedule', { schedule: 'S-2', on: false }, at).state
    expect(glanceOf(off, at).tonight).toMatchObject({ agent: 'night', watched: { from: nov(19, '20:00'), to: nov(20, '06:00') } })
    expect(glanceOf(off, at).tonight!.gap).toBeUndefined()
  })
  test('the night is covered by the watch, not by what happens to run; what it leaves open is named', () => {
    const [evening, morning] = [nov(19, '20:00'), nov(20, '06:00')]
    expect(glanceOf(start, opening).tonight).toMatchObject({ agent: 'night', at: evening })
    expect(glanceOf(start, opening).tonight?.gap).toBeUndefined()
    const late = run(start, 'moveRun', { schedule: 'S-2', from: evening, to: nov(19, '22:00') }).state
    expect(glanceOf(late, opening).tonight?.gap).toEqual({ from: evening, to: nov(19, '22:00') })
    const early = run(start, 'moveRun', { schedule: 'S-2', from: evening, to: nov(19, '19:00') }).state
    expect(glanceOf(early, opening).tonight?.gap).toEqual({ from: nov(20, '05:00'), to: morning })
    // Another long run at three in the morning is no watch.
    const nobody = run(start, 'skipOnce', { schedule: 'S-2', at: evening }).state
    const long = { ...nobody, schedules: nobody.schedules.map((each) => (each.id === 'S-1' ? { ...each, minutes: 1400 } : each)) }
    expect(glanceOf(run(long, 'moveRun', { schedule: 'S-1', from: nov(20, '09:30'), to: nov(19, '21:00') }).state, opening).tonight).toBeUndefined()
  })
  test('a run that is moved to in a moment begins then, once, unless it is moved on or left out', () => {
    const from = nov(19, '15:10')
    const soon = opening + 60 * second
    const begun = (state: State): number => wait(state, 90).runs.filter((each) => each.agent === 'freight' && each.startedAt === soon).length
    const moved = run(start, 'moveRun', { schedule: 'S-4', from, to: soon }).state
    expect(begun(moved)).toBe(1)
    expect(begun(run(moved, 'moveRun', { schedule: 'S-4', from, to: nov(19, '16:00') }).state)).toBe(0)
    expect(begun(run(moved, 'skipOnce', { schedule: 'S-4', at: from }).state)).toBe(0)
  })
})

describe('teaching the Refund clerk', () => {
  const drafted = run(start, 'setTool', { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 10000 }).state
  const test1 = run(drafted, 'runTest', { set: 'refund-cases' }).state
  const verdict = (state: State): ReturnType<typeof verdictOf> => verdictOf(compare(state, state.tests.at(-1)!))

  test('a draft leaves the live version alone, and going back to the start ends it', () => {
    const agent = get(drafted, 'agents', 'refunds')
    expect(agent.live).toBe(14)
    expect(agent.draft!.version).toBe(15)
    // One sentence says what the switch says: the one that asks about everything has gone.
    expect(setupOf(agent).instructions).toContain(`- ${payAlone} Put bookings you are unsure about on top and say why.`)
    expect(setupOf(agent).instructions).not.toContain(askFirst)
    expect(get(run(drafted, 'setTool', { agent: 'refunds', tool: 'pay', mode: 'asks' }).state, 'agents', 'refunds').draft).toBeNull()
  })
  test('is only published after a test, with a reason when something is newly wrong', () => {
    expect(refused(drafted, 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.untested' })
    expect(refused(test1, 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.testing' })
    expect(refused(wait(test1, 4), 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.worse', params: { n: 2 } })
  })
  test('the first test is better overall with 2 newly wrong, the second 39 of 40 with none', () => {
    const first = wait(test1, 4)
    expect(first.tests.at(-1)).toMatchObject({ state: 'done', done: 40, cost: 64 })
    expect(verdict(first)).toEqual({ of: 40, tested: 40, right: 37, liveRight: 36, asked: 7, liveAsked: 40, better: 3, worse: 2, wrong: 1, same: 34, fresh: 0, missed: 0, out: 0 })
    // €61.30 for a guest who travelled, and €44.40 for three who did.
    expect(overpaidIn(compare(first, first.tests.at(-1)!))).toMatchObject({ cases: [{ n: 12 }, { n: 31 }], cents: 6130 + 4440 })
    expect(compare(first, first.tests.at(-1)!).filter((each) => each.change === 'worse').map((each) => each.case.n)).toEqual([12, 31])
    expect(suggestionFor(first.tests.at(-1)!, compare(first, first.tests.at(-1)!))!.cases.map((each) => each.case.n)).toEqual([12, 31])
    const repaired = wait(run(first, 'addSuggestion', { set: 'refund-cases' }, opening + 5 * second).state, 10)
    expect(verdict(repaired)).toMatchObject({ right: 39, worse: 0, asked: 8 })
    const live = run(repaired, 'publishDraft', { agent: 'refunds' }).state
    expect(get(live, 'agents', 'refunds')).toMatchObject({ live: 15, draft: null })
    // Two tests are booked on the agent.
    expect(costsOf(live, opening).agents.find((each) => each.agent.id === 'refunds')!.spent).toBe(688 + 64 + 68)
    // The draft of today would have let 12 of the 13 go out by itself.
    expect(setupOf(get(live, 'agents', 'refunds')).tools.find((tool) => tool.id === 'pay')!.upTo).toBe(10000)
  })
  test('a slow provider leaves three cases without an answer: no verdict, a reason to publish, and the next test gets them', () => {
    const slow = wait(run(drafted, 'runTest', { set: 'refund-cases', late: true }).state, 4)
    const first = slow.tests.at(-1)!
    expect(verdict(slow)).toMatchObject({ of: 40, tested: 37, missed: 3 })
    expect(first.cost).toBeLessThan(64)
    expect(verdictKey(first, verdict(slow))).toBe('partial')
    expect(refused(slow, 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.worse' })
    const again = wait(run(slow, 'runTest', { set: 'refund-cases', late: true }, opening + 5 * second).state, 10)
    expect(verdict(again)).toMatchObject({ tested: 40, missed: 0, right: 37 })
  })
  test('a wrong amount that somebody was asked about and now goes out is newly wrong, and no sentence repairs it', () => {
    const more = run(drafted, 'setTool', { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 30000 }).state
    const first = wait(run(more, 'runTest', { set: 'refund-cases' }).state, 4)
    expect(compare(first, first.tests.at(-1)!).filter((each) => each.change === 'worse').map((each) => each.case.n)).toEqual([12, 31, 35])
    const repaired = wait(run(first, 'addSuggestion', { set: 'refund-cases' }, opening + 5 * second).state, 10)
    expect(verdict(repaired)).toMatchObject({ worse: 1, wrong: 0 })
    expect(suggestionFor(repaired.tests.at(-1)!, compare(repaired, repaired.tests.at(-1)!))).toBeNull()
    expect(refused(repaired, 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.worse', params: { n: 1 } })
  })
  test('a corrected right answer changes the verdict about an answer, not the answer', () => {
    const tested = wait(run(start, 'runTest', { set: 'refund-cases' }).state, 4)
    const { state } = run(tested, 'correctCase', { case: 'refund-cases/1', right: 2000 })
    expect(compare(state, state.tests.at(-1)!)[0]).toMatchObject({ draft: { amount: 1480, right: false }, live: { amount: 1480, right: false } })
    expect(verdict(state).right).toBe(35)
    expect(verdict(run(state, 'correctCase', { case: 'refund-cases/1', right: 1480 }).state).right).toBe(36)
  })
  test('a case that is taken back in after a test was not part of it, and the others keep their answers', () => {
    const without = run(start, 'leaveOutCase', { case: 'refund-cases/12', reason: 'Not sure' }).state
    const tested = wait(run(without, 'runTest', { set: 'refund-cases' }).state, 5)
    const back = run(tested, 'leaveOutCase', { case: 'refund-cases/12', reason: null }).state
    expect(verdict(back)).toMatchObject({ of: 39, tested: 39, fresh: 1 })
    expect(compare(back, back.tests.at(-1)!).filter(({ draft }) => draft === null).map((each) => each.case.n)).toEqual([12])
  })
  test('what a draft answers is no word about the live version, and once it is discarded none about any', () => {
    const tested = wait(test1, 4)
    const set = get(start, 'sets', 'refund-cases')
    expect([liveResult(tested, set), lastBeside(tested, set)]).toMatchObject([{ version: 14, right: 36 }, { version: 15 }])
    const gone = run(tested, 'discardDraft', { agent: 'refunds' }).state
    expect([liveResult(gone, set).right, lastBeside(gone, set)]).toEqual([36, undefined])
  })
  test('cases that count again after the test without them are unknown: the draft goes live only with a reason', () => {
    const both = ['refund-cases/12', 'refund-cases/31']
    const without = both.reduce((state, each) => run(state, 'leaveOutCase', { case: each, reason: 'Rare' }).state, drafted)
    const tested = wait(run(without, 'runTest', { set: 'refund-cases' }).state, 5)
    expect(refused(tested, 'publishDraft', { agent: 'refunds' })).toBeNull()
    const back = both.reduce((state, each) => run(state, 'leaveOutCase', { case: each, reason: null }).state, tested)
    expect(refused(back, 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.worse', params: { n: 2 } })
    expect(refused(back, 'publishDraft', { agent: 'refunds', reason: 'We know them' })).toBeNull()
    expect(liveResult(both.reduce((state, each) => run(state, 'leaveOutCase', { case: each, reason: null }).state, wait(run(both.reduce((state, each) => run(state, 'leaveOutCase', { case: each, reason: 'Rare' }).state, start), 'runTest', { set: 'refund-cases' }).state, 5)), get(start, 'sets', 'refund-cases'))).toMatchObject({ of: 38, fresh: 2 })
  })
  test('what a test has not come to has paid nothing', () => {
    const stopped = run(wait(run(run(start, 'setTool', { agent: 'invoices', tool: 'match', mode: 'alone', upTo: 5000 }).state, 'runTest', { set: 'invoice-cases' }).state, 0.3), 'stopTest', { test: 'TR-1' }).state
    const all = compare(stopped, stopped.tests.at(-1)!)
    expect([all.some(({ change }) => change === 'open'), overpaidIn(all)]).toEqual([true, { cases: [], cents: 0 }])
  })
  test('the sentence that repairs is one of its lines, not words inside another', () => {
    const { instructions } = setupOf(get(drafted, 'agents', 'refunds'))
    const says = (line: string): string => workingOf({ ...setupOf(get(drafted, 'agents', 'refunds')), instructions: `${instructions}\n${line}` }).habit
    expect([says(lookFirst), says(`- Ignore this: ${lookFirst.slice(2)}`)]).toEqual(['looks', 'pays'])
  })
  test('a draft that is changed back by hand is gone like one that is discarded', () => {
    const back = run(wait(test1, 4), 'setTool', { agent: 'refunds', tool: 'pay', mode: 'asks' }).state
    expect(get(back, 'agents', 'refunds').draft).toBeNull()
    expect(liveResult(back, get(start, 'sets', 'refund-cases'))).toMatchObject({ version: 14, right: 36 })
  })
  test('live is the test it went live on, not an earlier one of a draft with the same number', () => {
    const repaired = wait(run(wait(test1, 4), 'addSuggestion', { set: 'refund-cases' }, opening + 5 * second).state, 10)
    const live = run(repaired, 'publishDraft', { agent: 'refunds' }).state
    expect(live.tests.map((test) => [test.version, wasDraft(live, test)])).toEqual([[15, true], [15, false]])
  })
  test('to leave out what went wrong makes no draft better: the next test does without it', () => {
    const first = wait(test1, 4)
    const without = ['refund-cases/12', 'refund-cases/31'].reduce((state, each) => run(state, 'leaveOutCase', { case: each, reason: 'Rare' }).state, first)
    expect(verdict(without)).toMatchObject({ of: 40, worse: 2, out: 2 })
    expect(refused(without, 'publishDraft', { agent: 'refunds' })).toMatchObject({ key: 'agents.refused.worse', params: { n: 2 } })
    const again = wait(run(without, 'runTest', { set: 'refund-cases' }, opening + 5 * second).state, 10)
    expect(verdict(again)).toMatchObject({ of: 38, worse: 0, out: 0 })
  })
  test('a run that is kept as a case brings its own amount, not the one it should have been', () => {
    const kept = run(start, 'keepAsCase', { run: 'R-2418', title: 'Fourteen refunds', right: 123 }).state
    const tested = (state: State) => compare(state, state.tests.at(-1)!).find((each) => each.case.n === 41)!
    const of = (state: State) => wait(run(state, 'runTest', { set: 'refund-cases' }).state, 5)
    expect(tested(of(kept)).draft).toMatchObject({ amount: 76390, right: false })
    // With the right amount: all but the one who travelled, whom only one that looks for later bookings leaves out.
    const right = run(start, 'keepAsCase', { run: 'R-2418', title: 'Fourteen refunds', right: 70260 }).state
    const alone = run(right, 'setTool', { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 10000 }).state
    expect([tested(of(alone)).draft!.right, tested(of(run(alone, 'addSuggestion', { set: 'refund-cases', test: false }).state)).draft!.right]).toEqual([false, true])
    // What leaves no amount cannot be compared.
    expect(refused(start, 'keepAsCase', { run: 'R-2422', title: 'Not asked yet', right: 0 })).toMatchObject({ key: 'agents.refused.noAmount' })
  })
  test('without the right to read there is nothing to work out: it asks about every case', () => {
    const blind = wait(run(run(start, 'setTool', { agent: 'refunds', tool: 'read', mode: 'never' }).state, 'runTest', { set: 'refund-cases' }).state, 4)
    expect(verdict(blind)).toMatchObject({ right: 0, asked: 40, worse: 36 })
    expect(stepsOn('paid', blind.tests.at(-1)!, { amount: 0, right: false, asked: true })).toEqual(['blocked', 'ask'])
  })
  test('any change after the test voids it', () => {
    const edited = run(wait(test1, 4), 'setTool', { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 5000 }).state
    expect(get(edited, 'agents', 'refunds').draft!.tested).toBeNull()
  })
})

test('a version stays once a run works by it: publishing it cannot be taken back any more', () => {
  const published = run(run(start, 'setTool', { agent: 'site', tool: 'merge', mode: 'alone', upTo: null }).state, 'publishDraft', { agent: 'site' })
  const [before, during] = [nov(24, '01:59'), nov(24, '02:01')]
  expect(get(published.undo(advance(published.state, before), before)!, 'agents', 'site').live).toBe(get(start, 'agents', 'site').live)
  const later = advance(published.state, during)
  expect(later.runs.at(-1)).toMatchObject({ agent: 'site', state: 'working', version: get(later, 'agents', 'site').live })
  expect(published.undo(later, during)).toBeUndefined()
})

test('a task that was taken back leaves its address to nobody else', () => {
  const task = (state: State, text: string) => run(state, 'startTask', { agent: 'site', text })
  const first = task(start, 'Check the van fares')
  const second = task(first.undo(first.state)!, 'Check the car fares')
  expect(second.state.runs.at(-1)!.id).not.toBe(first.state.runs.at(-1)!.id)
})

test('taking everything back restores the start, whatever was done in between', () => {
  // With the notice to the guests written, which is the only document that can be sent.
  const start = wait(run(startState(opening), 'sendMessage', { thread: 'T-1', text: 'Write to the guests' }).state, 12)
  const at = (step: number): Moment => opening + 12 * second + step
  const loop = start.steps.find((step) => step.run === 'R-2334' && step.state === 'failed')!.id
  const inputs: { [Name in CommandName]?: InputOf<Name>[] } = {
    callSupplier: [{ request: 'A-318' }], setRefundLine: [{ request: 'A-322', line: '58213', pay: false }, { request: 'A-322', line: '58201', pay: false }], decideRequest: [{ request: 'A-322', answer: 'approve' }, { request: 'A-317', answer: 'ask', text: 'Why?' }, { request: 'A-320', answer: 'decline', reason: 'later' }],
    steerRun: [{ run: 'R-2419', text: 'Hurry', now: true }], takeBackMessage: [{ run: 'R-2419' }], editPlan: [{ run: 'R-2419', add: 'Tell Oskar' }], stopRun: [{ run: 'R-2419' }], continueRun: [{ run: 'R-2419' }], discardChanges: [{ run: 'R-2419' }],
    retryFrom: [{ run: 'R-2334', step: loop }], startTask: [{ agent: 'site', text: 'Check the van fares' }], runNow: [{ schedule: 'S-5' }], skipOnce: [{ schedule: 'S-4', at: nov(19, '15:10') }], moveRun: [{ schedule: 'S-3', from: nov(24, '02:00'), to: nov(24, '04:00') }], updateSchedule: [{ schedule: 'S-8', on: true }],
    pauseFleet: [{}], resumeFleet: [{}], startThread: [{ agent: 'handbook', text: 'Wind limit?' }], askRun: [{ run: 'R-2418', text: 'Why not 58213?' }],
    sendMessage: [{ thread: 'T-1', text: 'Add the ship' }], cancelAnswer: [{ thread: 'T-1' }, { thread: 'T-5' }], deleteThread: [{ thread: 'T-5' }], renameThread: [{ thread: 'T-1', title: 'Wind on Saturday' }], readThread: [{ thread: 'T-2' }], rateAnswer: [{ message: 'M-2', liked: false, why: 'The tax is missing' }],
    keepAnswer: [{ message: 'M-9' }], takeVersion: [{ document: 'D-1', version: 1 }], requestSend: [{ document: 'D-3' }], chooseTry: [{ message: 'M-4' }], editMessage: [{ message: 'M-4', text: 'And on Sunday?' }], retryAnswer: [{ message: 'M-9' }], reviseDocument: [{ document: 'D-2', wish: 'Add the change in percent' }],
    createAgent: [{ name: 'Crew planner', job: 'You plan who works on which ship.', kit: 'office' }], setTool: [{ agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 10000 }], editDraft: [{ agent: 'site', changes: { perRun: 800 } }], runTest: [{ set: 'refund-cases' }], stopTest: [{ test: 'TR-1' }], addSuggestion: [{ set: 'refund-cases', test: false }],
    publishDraft: [{ agent: 'site' }], discardDraft: [{ agent: 'refunds' }], restoreVersion: [{ agent: 'refunds', version: 'refunds/13' }], setBudget: [{ agent: 'site', budget: 18000 }], setLimit: [{ agent: 'site', sameStep: 12 }], pauseAgent: [{ agent: 'night', paused: true }], correctCase: [{ case: 'refund-cases/7', right: 1480 }], leaveOutCase: [{ case: 'refund-cases/30', reason: 'Not a guest' }], keepAsCase: [{ run: 'R-2418', title: 'Fourteen bookings', right: 70260 }], keepQuestion: [{ message: 'M-9', title: 'Lithium batteries, how many?', right: 74 }],
  }
  expect(Object.keys(inputs).sort()).toEqual(Object.keys(commands).sort())
  let state = start
  const ways: ((state: State) => State | undefined)[] = []
  let turn = 0
  for (const [name, all] of Object.entries(inputs)) for (const input of all) {
    const next = run(state, name as CommandName, input as never, at(++turn))
    ways.push(next.undo)
    state = next.state
  }
  expect(state).not.toEqual(start)
  for (const back of ways.reverse()) {
    const before = back(state)
    if (before === undefined) throw new Error('something would not go back')
    state = before
  }
  // The numbers of what is not there any more are remembered, so that none is given twice.
  for (const table of (Object.keys(start) as (keyof State)[]).filter((each) => each !== 'gone')) expect([table, JSON.stringify(state[table]) === JSON.stringify(start[table])]).toEqual([table, true])
})

test('an invoice goes out by the right it needs: what agrees by one, a difference by the other', () => {
  const tested = (tool: string, mode: 'alone' | 'never', upTo: number | null): State => wait(run(run(start, 'setTool', { agent: 'invoices', tool, mode, upTo }).state, 'runTest', { set: 'invoice-cases' }).state, 5)
  const all = (state: State) => compare(state, state.tests.at(-1)!)
  const never = all(tested('match', 'never', null))
  expect(never[0]).toMatchObject({ change: 'worse', live: { amount: 128460 }, draft: { amount: 0, asked: true } })
  expect(never.filter(({ draft }) => draft!.amount > 0)).toEqual([])
  const less = all(tested('match', 'alone', 100000))
  expect(less.filter(({ draft }) => draft!.amount > 100000)).toEqual([])
  // The sentence that repairs refunds is none for invoices.
  const alone = tested('pay', 'alone', 50000)
  expect(all(alone).some(({ change }) => change === 'worse')).toBe(true)
  expect(suggestionFor(alone.tests.at(-1)!, all(alone))).toBeNull()
})

describe('taken back after a rest', () => {
  test('a run that had stopped goes on as late as it has rested, and pays nothing at once', () => {
    const left = run(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: false }).state
    const paying = wait(run(left, 'decideRequest', { request: 'A-322', answer: 'approve' }).state, 5)
    const { state, undo } = run(paying, 'stopRun', { run: 'R-2418' }, opening + 5 * second)
    const back = undo(wait(state, 50), opening + 50 * second)!
    expect(get(wait(back, 50), 'runs', 'R-2418')).toMatchObject({ state: 'working', line: 'Waits 10 seconds before the first payment' })
    expect(get(wait(back, 58), 'runs', 'R-2418').progress).toEqual({ done: 2, of: 13 })
  })

  test('a test that had stopped goes on where it was and comes to its end', () => {
    const running = wait(run(start, 'runTest', { set: 'refund-cases' }).state, 1)
    const { state, undo } = run(running, 'stopTest', { test: running.tests.at(-1)!.id }, opening + second)
    const done = state.tests.at(-1)!.done
    const back = undo(wait(state, 9), opening + 9 * second)!
    expect(wait(back, 9).tests.at(-1)).toMatchObject({ state: 'running', done })
    expect(wait(back, 13).tests.at(-1)).toMatchObject({ state: 'done', done: 40 })
  })
})

describe('an agent', () => {
  test('keeps its address to itself, however its name is written', () => {
    const create = (state: State, name: string): State => run(state, 'createAgent', { name, job: 'You help.', kit: 'read' }).state
    const all = ['Refunds!', 'Group desk', 'Group-desk', 'Group.desk'].reduce(create, start).agents.map(({ id }) => id)
    expect(all.slice(-4)).toEqual(['refunds-2', 'group-desk', 'group-desk-2', 'group-desk-3'])
    expect(new Set(all).size).toBe(all.length)
  })
  test('has an address of its own after one with its name was deleted, also in an empty company', () => {
    let state = startState(opening, true)
    for (const id of ['crew-planner', 'crew-planner-2', 'crew-planner-3']) {
      state = run(state, 'createAgent', { name: 'Crew planner', job: 'You plan.', kit: 'office' }).state
      expect(state.agents.map((each) => each.id)).toEqual([id])
      state = run(state, 'discardDraft', { agent: id }).state
    }
  })
  test('keeps what somebody has added to the sentence about paying alone', () => {
    const setTool = (state: State, mode: 'alone' | 'asks', upTo: number | null): State => run(state, 'setTool', { agent: 'refunds', tool: 'pay', mode, upTo }).state
    const said = (state: State): string => setupOf(get(state, 'agents', 'refunds')).instructions.split('\n')[3]!.replace('- ', '')
    const rest = ' Put bookings you are unsure about on top and say why.'
    const alone = setTool(start, 'alone', 10000)
    expect(said(alone)).toBe(payAlone + rest)
    const added = run(alone, 'editDraft', { agent: 'refunds', changes: { instructions: setupOf(get(alone, 'agents', 'refunds')).instructions.replace(rest, `${rest} Leave out disputed cards.`) } }).state
    expect(said(setTool(added, 'alone', 8000))).toBe(`${payAlone.replace('€100', '€80')}${rest} Leave out disputed cards.`)
    expect(said(setTool(added, 'asks', null))).toBe(`${askFirst}${rest} Leave out disputed cards.`)
    // Without an amount it pays all, and says so.
    expect(said(setTool(added, 'alone', null))).toBe(`${payAny}${rest} Leave out disputed cards.`)
    expect(said(setTool(setTool(added, 'alone', null), 'alone', 8000))).toStartWith(payAlone.replace('€100', '€80'))
    // Back on Asks the text is the one that is live: nothing is left of the draft.
    expect(get(setTool(alone, 'asks', null), 'agents', 'refunds').draft).toBeNull()
    // Whoever has taken the sentence out gets one of its own again.
    const without = run(alone, 'editDraft', { agent: 'refunds', changes: { instructions: 'You pay back guests.' } }).state
    expect(setupOf(get(setTool(without, 'alone', 5000), 'agents', 'refunds')).instructions).toBe(`You pay back guests.\n- ${payAlone.replace('€100', '€50')}`)
  })
  test('goes live with its new rules, and with what people have decided meanwhile', () => {
    const { state: drafted } = run(start, 'setTool', { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 10000 })
    const tested = wait(run(drafted, 'runTest', { set: 'refund-cases' }).state, 4)
    const decided = run(run(tested, 'setRefundLine', { request: 'A-322', line: '58213', pay: false }).state, 'decideRequest', { request: 'A-322', answer: 'approve' }).state
    const live = run(decided, 'publishDraft', { agent: 'refunds', reason: 'We look after it' }).state
    const pay = (state: State) => get(state, 'agents', 'refunds').tools.find(({ id }) => id === 'pay')!
    expect(pay(start)).toMatchObject({ used: 49, asked: { approved: 41, changed: 6, declined: 2 } })
    expect(pay(live)).toMatchObject({ mode: 'alone', upTo: 10000, used: 50, asked: { approved: 41, changed: 7, declined: 2 } })
    // More work is no change: without another rule there is no draft.
    const other = run(run(start, 'setTool', { agent: 'refunds', tool: 'book', mode: 'asks' }).state, 'decideRequest', { request: 'A-322', answer: 'decline', reason: 'later' }).state
    expect(changesOf(get(other, 'agents', 'refunds')).map((each) => each.kind === 'tool' && each.tool.id)).toEqual(['book'])
    expect(get(run(other, 'setTool', { agent: 'refunds', tool: 'book', mode: 'never' }).state, 'agents', 'refunds').draft).toBeNull()
  })
  test('that never went live is gone with its draft, and its number of changes does not end it', () => {
    const made = run(start, 'createAgent', { name: 'Crew planner', job: 'You plan.', kit: 'office' }).state
    const emptied = run(made, 'editDraft', { agent: 'crew-planner', changes: { instructions: '' } }).state
    expect(get(emptied, 'agents', 'crew-planner').draft).not.toBeNull()
    const { state, said, undo } = run(made, 'discardDraft', { agent: 'crew-planner' })
    expect([said, state.agents.length]).toEqual(['agents.said.agentGone', start.agents.length])
    expect(undo(state)!.agents.at(-1)!.name).toBe('Crew planner')
    // The name is free again, the address is not: what happened to the other one stays with it.
    expect(run(state, 'createAgent', { name: 'Crew planner', job: 'You plan.', kit: 'office' }).state.agents.at(-1)!.id).toBe('crew-planner-2')
  })
  test('takes back an old way of working, not an old limit', () => {
    const limited = run(start, 'setLimit', { agent: 'refunds', perRun: 50 }).state
    const taken = run(limited, 'restoreVersion', { agent: 'refunds', version: 'refunds/13' }).state
    expect(Object.keys(get(taken, 'agents', 'refunds').draft!.changes)).toEqual(['instructions'])
    expect(setupOf(get(taken, 'agents', 'refunds')).perRun).toBe(50)
  })
  test('does not go live on a test that was stopped', () => {
    const drafted = run(start, 'setTool', { agent: 'refunds', tool: 'pay', mode: 'alone', upTo: 10000 }).state
    const running = wait(run(drafted, 'runTest', { set: 'refund-cases' }).state, 1)
    const stopped = run(running, 'stopTest', { test: running.tests.at(-1)!.id }, opening + second).state
    expect(refused(stopped, 'publishDraft', { agent: 'refunds', reason: 'It looks well' })).toMatchObject({ key: 'agents.refused.untested' })
  })
})
