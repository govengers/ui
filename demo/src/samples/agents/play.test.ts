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
import { get, set } from './rules/tables'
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
  expect(get(state, 'runs', 'R-2410')).toMatchObject({ state: 'yours', line: 'Waits 10 seconds, then releases €18,423.00, 1 still waits for you' })
  expect(get(advance(start, at + 11 * second), 'runs', 'R-2410')).toMatchObject({ state: 'yours', line: '26 matched and released, 1 still waits for you' })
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
  expect(asked).toMatchObject({ run: 'R-2418', state: 'pending', lead: '6 are paid, €314.00. The other 7 refunds, €388.60, wait for your answer.', due: get(start, 'requests', 'A-322').due })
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
    // The pace counts full days only, so today's work does not move it; what a colleague lets go on at 09:47 is a run of yesterday.
    expect(costs.pace).toBe(seconds <= 300 ? 39108 : 39113)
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

const act = <Name extends keyof typeof commands>(state: State, name: Name, input: Parameters<(typeof commands)[Name]>[1], seconds: number): State => {
  const outcome = perform(commands[name] as never, after(seconds, state), input, opening + seconds * second)
  if ('refused' in outcome) throw new Error(outcome.refused.key)
  return outcome.state
}
const asks = (state: State, run: string) => state.requests.find((request) => request.run === run && request.state === 'pending')!

describe('a limit', () => {
  const limited = act(start, 'setLimit', { agent: 'invoices', perRun: 5 }, 0)

  test('stops a run that goes over it, also one that is at work, and asks', () => {
    // The 31 invoices of this morning have cost more than that already.
    expect(get(after(5, limited), 'runs', 'R-2420')).toMatchObject({ state: 'yours', limit: 'asked', results: 23 })
    const begun = act(after(6, act(limited, 'runNow', { schedule: 'S-1' }, 5)), 'pauseAgent', { agent: 'reviews', paused: false }, 6)
    const run = begun.runs.at(-1)!
    const over = after(120, begun)
    // Before the step that would cost more than the limit leaves, not after it.
    expect(get(over, 'runs', run.id)).toMatchObject({ state: 'yours', line: 'At its limit, waits for you', cost: 4, results: 0 })
    expect(asks(over, run.id)).toMatchObject({ run: run.id, state: 'pending', lead: 'It has cost €0.04, and "Compare them with orders and deliveries" costs about €0.21 more. Its limit is €0.05.' })
    expect(stepsOf(over, get(over, 'runs', run.id)).map(({ done }) => done)).toEqual(['Read 3 invoices'])
    const on = act(over, 'decideRequest', { request: asks(over, run.id).id, answer: 'on' }, 130)
    expect(get(after(131, on), 'runs', run.id).state).toBe('working')
    expect(get(after(300, on), 'runs', run.id)).toMatchObject({ state: 'done', results: 3 })
    const ended = act(over, 'decideRequest', { request: asks(over, run.id).id, answer: 'stop' }, 130)
    expect(get(after(400, ended), 'runs', run.id)).toMatchObject({ state: 'stopped', results: 0, cost: 4 })
    // From its own page it can still go on, and comes to its end.
    expect(get(after(600, act(ended, 'continueRun', { run: run.id }, 410)), 'runs', run.id)).toMatchObject({ state: 'done', results: 3 })
  })

  test('of nobody stops a run on an ordinary day', () => {
    expect(advance(start, nov(24, '09:00')).requests.filter(({ body }) => body.kind === 'question' && body.limit !== undefined)).toEqual([])
  })

  test('counts for a task as well', () => {
    const asked = act(act(start, 'setLimit', { agent: 'site', perRun: 10 }, 0), 'startTask', { agent: 'site', text: 'Check the van fares' }, 1)
    expect(get(after(120, asked), 'runs', asked.runs.at(-1)!.id)).toMatchObject({ state: 'yours', cost: 7 })
  })
})

describe('what a run does follows from its rights and its plan', () => {
  /** One right of Invoice matcher, live: to release what matches. */
  const right = (mode: 'asks' | 'never' | 'alone', upTo: number | null = null, state = start, of = 'match'): State => {
    const agent = get(state, 'agents', 'invoices')
    const { id, setup } = get(state, 'versions', `invoices/${agent.live}`)
    const tools = agent.tools.map((tool) => (tool.id === of ? { ...tool, mode, upTo } : tool))
    return set(set(state, 'versions', id, { setup: { ...setup, tools } }), 'agents', agent.id, { tools })
  }
  const begin = (state: State): { state: State; run: string } => { const begun = act(state, 'runNow', { schedule: 'S-1' }, 40); return { state: begun, run: begun.runs.at(-1)!.id } }

  test('what stands on Asks waits for a yes, what stands on Never is left out', () => {
    const { state, run } = begin(right('asks'))
    const waits = after(120, state)
    expect(get(waits, 'runs', run)).toMatchObject({ state: 'yours', line: 'Waits for your yes: Release what agrees', results: 0 })
    expect(get(after(200, act(waits, 'decideRequest', { request: asks(waits, run).id, answer: 'on' }, 130)), 'runs', run)).toMatchObject({ state: 'done', results: 3 })
    const never = begin(right('never'))
    expect(get(after(120, never.state), 'runs', never.run)).toMatchObject({ state: 'done', line: 'Done without "Release what agrees"', results: 0 })
  })

  test('what it may not read it compares nothing with, and releases nothing on it', () => {
    const { state, run } = begin(right('never', null, start, 'read'))
    const over = after(120, state)
    expect(get(over, 'runs', run)).toMatchObject({ state: 'done', results: 0, cost: 4, line: 'Done without "Compare them with orders and deliveries" and "Release what agrees"' })
    expect(over.steps.filter((step) => step.run === run).map(({ done }) => done)).toEqual(['Read 3 invoices'])
  })

  test('a limit holds for the first step as well', () => {
    const { state, run } = begin(act(start, 'setLimit', { agent: 'invoices', perRun: 3 }, 0))
    expect(get(state, 'runs', run)).toMatchObject({ state: 'yours', cost: 0, line: 'At its limit, waits for you' })
    expect(asks(state, run).lead).toBe('It has cost €0.00, and "Read the invoices" costs about €0.04 more. Its limit is €0.03.')
    expect(get(after(200, act(state, 'decideRequest', { request: asks(state, run).id, answer: 'on' }, 60)), 'runs', run)).toMatchObject({ state: 'done', results: 3 })
  })

  test('over the amount it may do alone it asks before it does it, and says which', () => {
    // The three invoices since this morning: €612.40, €1,184.20 and €388.00.
    const { state, run } = begin(right('alone', 100000))
    const waits = after(120, state)
    expect(get(waits, 'runs', run)).toMatchObject({ state: 'yours', results: 0 })
    expect(asks(waits, run)).toMatchObject({ tool: 'match', lead: '1 of 3 is over €1,000.00: €1,184.20.', rule: '"Release a matched invoice" stands on Alone up to €1,000.00.' })
    const free = begin(right('alone', 200000))
    expect(get(after(120, free.state), 'runs', free.run)).toMatchObject({ state: 'done', results: 3 })
  })

  test('a run that has begun keeps the rights it began with', () => {
    const { state, run } = begin(start)
    expect(get(after(120, set(state, 'agents', 'invoices', { live: 99, tools: get(right('never', null, state), 'agents', 'invoices').tools })), 'runs', run)).toMatchObject({ state: 'done', results: 3 })
  })

  test('the yes to a limit is no yes to a step that asks', () => {
    const { state, run } = begin(act(right('asks'), 'setLimit', { agent: 'invoices', perRun: 5 }, 0))
    const limit = after(120, state)
    expect(asks(limit, run)).toMatchObject({ tool: null, body: { limit: 'perRun' } })
    const step = after(300, act(limit, 'decideRequest', { request: asks(limit, run).id, answer: 'on' }, 130))
    expect(get(step, 'runs', run)).toMatchObject({ state: 'yours', results: 0, line: 'Waits for your yes: Release what agrees' })
    expect(asks(step, run)).toMatchObject({ tool: 'match' })
  })

  test('Site mechanic asks before it merges its weekly updates', () => {
    const night = advance(start, nov(24, '03:00'))
    const run = night.runs.filter(({ agent }) => agent === 'site').at(-1)!
    expect(run).toMatchObject({ state: 'yours', results: 0, line: 'Waits for your yes: Merge the change' })
  })

  test('without the step that brings the result nobody says that there is one', () => {
    const { state, run } = begin(start)
    const cut = act(state, 'editPlan', { run, drop: `${run}/3` }, 41)
    expect(get(after(120, cut), 'runs', run)).toMatchObject({ state: 'done', line: 'Done without "Release what agrees"', results: 0 })
  })

  test('two steps with the same words are two steps, and the run comes to its end', () => {
    const asked = act(start, 'startTask', { agent: 'site', text: 'Check the van fares' }, 1)
    const { id } = asked.runs.at(-1)!
    const twice = act(asked, 'editPlan', { run: id, add: 'Answer' }, 2)
    const over = get(after(200, twice), 'runs', id)
    expect([over.state, over.cost]).toEqual(['done', 1 + 3 * 6])
  })
})

describe('refunds and invoices that take another way', () => {
  test('the last refund is refused by the bank and left out: the guests still hear of the others, and everything goes on', () => {
    let state = act(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: true }, 0)
    const { body } = get(state, 'requests', 'A-322')
    if (body.kind !== 'payments') throw new Error('no payments')
    const from = body.lines.findIndex(({ id }) => id === '58213')
    for (const { id } of body.lines.slice(from + 1)) state = act(state, 'setRefundLine', { request: 'A-322', line: id, pay: false }, 0)
    const stuck = after(60, act(state, 'decideRequest', { request: 'A-322', answer: 'approve' }, 0))
    expect(get(stuck, 'runs', 'R-2418').state).toBe('stuck')
    const refusal = stuck.requests.find((request) => request.run === 'R-2418' && request.state === 'pending')!
    const over = after(100, act(stuck, 'decideRequest', { request: refusal.id, answer: 'leave' }, 61))
    expect(get(over, 'runs', 'R-2418')).toMatchObject({ state: 'done', results: from })
  })

  test('what was paid before the run was ended counts', () => {
    const stuck = after(60, act(act(start, 'setRefundLine', { request: 'A-322', line: '58213', pay: true }, 0), 'decideRequest', { request: 'A-322', answer: 'approve' }, 0))
    const refusal = stuck.requests.find((request) => request.run === 'R-2418' && request.state === 'pending')!
    const ended = act(stuck, 'decideRequest', { request: refusal.id, answer: 'decline', reason: 'I check the list first' }, 61)
    // Six are paid, so it is not declined.
    expect(get(ended, 'runs', 'R-2418')).toMatchObject({ state: 'stopped', line: 'Stopped, the other refunds were not paid', results: 6 })
    expect(costsOf(ended, opening).agents.find(({ agent }) => agent.id === 'refunds')!.results).toBe(68)
  })

  test('a supplier who was asked answers, whatever else of the run still waits', () => {
    const asked = act(start, 'decideRequest', { request: 'A-317', answer: 'ask', text: 'Why is it dearer?' }, 0)
    const { results } = get(start, 'runs', 'R-2410')
    const answered = get(after(120, asked), 'runs', 'R-2410')
    expect(answered).toMatchObject({ state: 'yours', results: results + 1 })
    expect(answered.line).toContain('corrected the invoice')
    // The other way round: the account is settled first, and the answer is waited for.
    const settled = act(asked, 'decideRequest', { request: 'A-318', answer: 'decline', reason: 'It is not theirs' }, 5)
    expect(get(after(120, settled), 'runs', 'R-2410').results).toBe(results + 1)
  })
})
