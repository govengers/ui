// What happens by itself, without waiting for it: the simulation is a function of the state and the moment.
import { describe, expect, test } from 'bun:test'
import { commands, perform } from './commands'
import { skerrinLines } from './data/requests'
import { startState } from './data/start'
import type { Moment, State } from './model'
import { advance, nextCue } from './play/advance'
import { delay } from './play/plan'
import { costsOf } from './rules/costs'
import { deskOf, workedFrom } from './rules/desk'
import { sumOf } from './rules/fares'
import { glanceOf } from './rules/fleet'
import { you } from './rules/runs'
import { get } from './rules/tables'
import { nov, opening, second } from './rules/time'
import { euros } from './rules/words'
import { centsOf } from './rules/tokens'
import { stepsOf } from './rules/trace'

const start = startState(opening)
const after = (seconds: number, state = start): State => advance(state, opening + seconds * second)
const groups = (state: State, at: Moment): string[][] => Object.values(deskOf(state, at)).map((rows) => rows.map((row: { id: string }) => row.id))

test('nothing happens before its time', () => {
  expect(after(0)).toBe(start)
  expect(nextCue(start)).toMatchObject({ kind: 'test', at: opening + 2 * second })
})

test('the first two minutes: an answer, 31 invoices, a failed test, two new requests', () => {
  expect(get(after(5), 'runs', 'R-2423')).toMatchObject({ state: 'done', line: 'Answered Hanne Birk in 47 s', results: 1 })
  expect(get(after(5), 'messages', 'M-9')).toMatchObject({ state: 'done' })
  expect(get(after(20), 'runs', 'R-2420').progress).toEqual({ done: 27, of: 31 })
  expect(get(after(26), 'runs', 'R-2419').progress).toEqual({ done: 183, of: 218 })
  expect(get(after(28), 'runs', 'R-2419')).toMatchObject({ line: 'One test failed, changing refund.ts', state: 'working' })
  expect(get(after(37), 'runs', 'R-2420')).toMatchObject({ state: 'done', results: 31 })
  expect(groups(after(45), opening + 45 * second)[0]!.at(-1)).toBe('A-323')
  expect(get(after(100), 'runs', 'R-2419')).toMatchObject({ state: 'yours', cost: 271 })
  expect(groups(after(100), opening + 100 * second)).toEqual([
    ['A-322', 'A-321', 'A-317', 'A-318', 'A-319', 'A-320', 'A-323', 'A-324'], ['R-2422'], ['R-2420', 'R-2423', 'R-2416', 'R-2414', 'R-2415', 'R-2412', 'R-2409'],
  ])
})

test('at 09:46 the booking system answers; that run reads on, and asks for the refunds of its sailing', () => {
  const at = nov(19, '09:46')
  expect(get(advance(start, at - 1), 'runs', 'R-2422').state).toBe('waiting')
  expect(get(advance(start, at), 'runs', 'R-2422')).toMatchObject({ state: 'working', line: 'Looking for later bookings', progress: { done: 0, of: 19 } })
  expect(get(advance(start, at + 160 * second), 'runs', 'R-2422')).toMatchObject({ state: 'working', line: 'Working out each amount' })
  const end = advance(start, at + 600 * second)
  expect(get(end, 'runs', 'R-2422')).toMatchObject({ state: 'yours', line: 'Waits for your yes to 15 refunds' })
  const asked = end.requests.at(-1)!
  expect(asked.did).toStartWith('Read 19 payments and looked for later bookings of all 19 guests. 4 of them travelled')
  const paid = perform(commands.decideRequest, end, { request: asked.id, answer: 'approve' }, at + 600 * second)
  if ('refused' in paid) throw new Error(paid.refused.key)
  expect(get(advance(paid.state, at + 700 * second), 'runs', 'R-2422')).toMatchObject({ state: 'done', line: `15 paid, ${euros(sumOf(skerrinLines))}, all guests written to`, results: 15 })
  // Everything has an end; what is left in line is the next run of every schedule, once.
  expect(end.cues.map(({ kind, given }) => `${kind} ${given['schedule']}`)).toEqual(['planned S-1', 'planned S-2', 'planned S-3', 'planned S-4', 'planned S-5', 'planned S-7'])
})

test('a jump gives the same as waiting second by second', () => {
  let slow = start
  for (let at = 1; at <= 330; at++) slow = after(at, slow)
  expect(slow).toEqual(after(330))
  // And right across a planned run, by the minute.
  for (let at = opening + 330 * second; at <= nov(19, '20:01'); at += 60 * second) slow = advance(slow, at)
  expect(slow.runs).toEqual(advance(start, nov(19, '20:01')).runs)
})

test('at 09:47 a colleague is faster, in her name; whoever has answered before keeps the word', () => {
  const at = nov(19, '09:47')
  expect(get(advance(start, at - 1), 'requests', 'A-317').state).toBe('pending')
  const state = advance(start, at)
  expect(get(state, 'requests', 'A-317')).toMatchObject({ state: 'approved', decidedBy: 'priya', decidedAt: at })
  expect(state.entries.at(-1)).toMatchObject({ by: 'priya', run: 'R-2410', text: 'Approved invoice 88417, €18,423.00' })
  expect(you(state)).toBe(you(start))
  // The other request of that run still waits for you.
  expect(get(state, 'runs', 'R-2410')).toMatchObject({ state: 'yours', line: '26 matched and released, 1 still waits for you' })
  const declined = perform(commands.decideRequest, start, { request: 'A-317', answer: 'decline', reason: 'amount' }, opening)
  if ('refused' in declined) throw new Error('refused')
  expect(get(advance(declined.state, at), 'requests', 'A-317')).toMatchObject({ state: 'declined', decidedBy: you(start) })
})

test('a request somebody brings about takes no number of one that comes by itself', () => {
  const asked = perform(commands.requestSend, start, { document: 'D-1' }, opening + second)
  const state = after(120, 'refused' in asked ? { ...start, requests: [...start.requests, { ...get(start, 'requests', 'A-319'), id: 'A-323' }] } : asked.state)
  expect(new Set(state.requests.map(({ id }) => id)).size).toBe(state.requests.length)
})

test('the refund it was unsure about, paid all the same: the bank refuses it, and the others wait for an answer', () => {
  const doing = <Name extends keyof typeof commands>(state: State, name: Name, input: Parameters<(typeof commands)[Name]>[1], at: Moment): State => {
    const outcome = perform(commands[name] as never, state, input, at)
    if ('refused' in outcome) throw new Error(outcome.refused.key)
    return outcome.state
  }
  const paying = doing(doing(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: true }, opening), 'decideRequest', { request: 'A-322', answer: 'approve' }, opening)
  const stuck = advance(paying, opening + 40 * second)
  expect(get(stuck, 'runs', 'R-2418')).toMatchObject({ state: 'stuck', line: '6 of 14 paid, the bank refused 58213' })
  const asked = stuck.requests.at(-1)!
  expect(asked).toMatchObject({ run: 'R-2418', state: 'pending', lead: '6 are paid. The other 7 refunds wait for your answer.' })
  // It had worked since the yes, not since the morning.
  expect(workedFrom(get(stuck, 'runs', 'R-2418'), asked)).toBe(opening)
  expect(workedFrom(get(start, 'runs', 'R-2418'), get(start, 'requests', 'A-322'))).toBe(nov(19, '09:00'))
  expect(nextCue({ ...stuck, cues: stuck.cues.filter(({ run }) => run === 'R-2418') })).toBeUndefined()
  const at = opening + 60 * second
  const on = doing(stuck, 'decideRequest', { request: asked.id, answer: 'leave' }, at)
  expect(get(on, 'runs', 'R-2418')).toMatchObject({ state: 'working', progress: { done: 6, of: 13 } })
  const over = advance(on, at + 60 * second)
  expect(get(over, 'runs', 'R-2418')).toMatchObject({ state: 'done', line: '13 paid, €702.60, all guests written to', results: 13 })
  expect(stepsOf(over, get(over, 'runs', 'R-2418')).slice(-5).map(({ done }) => done)).toEqual(['Asked to pay 14 refunds', 'Paid 6 of 14 refunds', 'Could not pay 58213, two tries', 'Paid 7 refunds', 'Wrote to 13 guests'])
})

describe('planned runs', () => {
  const freight = (state: State) => state.runs.filter((run) => run.agent === 'freight' && run.from === 'schedule' && run.startedAt > opening)
  test('one begins when its time comes, works as long as such a run does, and ends with a result', () => {
    const at = nov(19, '15:10')
    expect(freight(advance(start, at - 1))).toEqual([])
    const [run] = freight(advance(start, at + 60 * second))
    expect(run).toMatchObject({ startedAt: at, state: 'working', title: '16:30 to Tarnholm: 8 declarations', line: 'Checking 8 declarations' })
    const over = advance(start, nov(19, '15:15'))
    expect(freight(over)[0]).toMatchObject({ state: 'done', since: nov(19, '15:15'), line: 'All 8 complete', results: 8 })
    expect(stepsOf(over, freight(over)[0]!).map(({ done, state }) => [done, state])).toEqual([['Read the list for the 16:30', 'done'], ['Checked 8 declarations', 'done'], ['Told the loading master', 'done']])
  })
  test('the night is covered before it begins and while it runs, and by nobody once the fleet rests', () => {
    const at = nov(19, '21:00')
    const evening = advance(start, at)
    expect([glanceOf(start, opening).tonight?.at, glanceOf(evening, at).tonight?.at]).toEqual([nov(19, '20:00'), nov(19, '20:00')])
    const paused = perform(commands.pauseFleet, evening, {}, at)
    expect('refused' in paused ? 'refused' : glanceOf(paused.state, at).tonight).toBeUndefined()
  })
  test('the days go on: every schedule brings its next run, one that is off brings none', () => {
    const week = advance(start, nov(26))
    const begun = Object.fromEntries(start.schedules.map(({ id, agent }) => [id, week.runs.filter((run) => run.agent === agent && run.from === 'schedule' && run.startedAt > opening).length]))
    expect(begun).toEqual({ 'S-1': 4, 'S-2': 7, 'S-3': 1, 'S-4': 19, 'S-5': 2, 'S-6': 0, 'S-7': 0, 'S-8': 0 })
    expect(get(advance(start, nov(26)), 'agents', 'freight')).toEqual(get(start, 'agents', 'freight'))
  })
  test('while its agent is paused it falls out, and the history says so', () => {
    const paused = { ...start, agents: start.agents.map((agent) => (agent.id === 'freight' ? { ...agent, paused: { by: 'maren', at: opening } } : agent)) } as State
    const state = advance(paused, nov(19, '15:20'))
    expect(freight(state)).toEqual([])
    expect(state.entries.find(({ agent }) => agent === 'freight')).toMatchObject({ at: nov(19, '15:10'), text: 'Left out, it was paused: Check the declarations of the next sailing' })
  })
  test('what was taken out of the plan of a run is not done, what was added is', () => {
    const begun = advance(start, nov(19, '15:10'))
    const [run] = freight(begun)
    const plan = [run!.plan[0]!, { ...run!.plan[1]!, state: 'dropped' as const }, run!.plan[2]!, { id: 'x', text: 'Print the list', state: 'open' as const, byYou: true }]
    const over = advance({ ...begun, runs: begun.runs.map((each) => (each.id === run!.id ? { ...each, plan } : each)) }, nov(19, '15:20'))
    expect(stepsOf(over, freight(over)[0]!).map(({ done }) => done)).toEqual(['Read the list for the 16:30', 'Told the loading master', 'Print the list'])
    expect(freight(over)[0]!.state).toBe('done')
  })
  test('held live updates keep it back, with the time it began at', () => {
    const at = nov(19, '15:12')
    expect(freight(advance(start, at, true))).toEqual([])
    expect(freight(advance(advance(start, at, true), at))[0]!.startedAt).toBe(nov(19, '15:10'))
  })
})

test('while it runs, a run still costs what its steps cost, and the month adds up', () => {
  for (const seconds of [10, 30, 60, 101, 300, 600]) {
    const state = after(seconds)
    for (const id of ['R-2419', 'R-2420', 'R-2421', 'R-2422', 'R-2423']) expect([seconds, id, centsOf(stepsOf(state, get(state, 'runs', id)))]).toEqual([seconds, id, get(state, 'runs', id).cost])
    const costs = costsOf(state, opening + seconds * second)
    expect(costs.spent).toBe(state.runs.reduce((sum, run) => sum + run.cost, 0))
    // The pace counts full days only, so today's work does not move it.
    expect(costs.pace).toBe(39108)
  }
})

test('held live updates rest; afterwards everything stands where it stands without them', () => {
  const held = advance(start, opening + 600 * second, true)
  // An answer in the chat is no update: whoever asks waits for it.
  expect(get(held, 'messages', 'M-9').state).toBe('done')
  expect(held.runs.filter((run) => run !== get(start, 'runs', run.id)).map(({ id }) => id)).toEqual(['R-2423'])
  expect(held.requests).toBe(start.requests)
  expect(advance(advance(start, opening + 600 * second, true), opening + 600 * second)).toEqual(after(600))
})

test('after a pause the runs come as much later as it was long', () => {
  const later = delay(start, () => 60 * second)
  expect(advance(later, opening + 60 * second)).toBe(later)
  expect(get(advance(later, opening + 65 * second), 'runs', 'R-2423').state).toBe('done')
})
