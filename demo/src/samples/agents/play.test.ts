// What happens by itself, without waiting for it: the simulation is a function of the state and the moment.
import { expect, test } from 'bun:test'
import { startState } from './data/start'
import type { Moment, State } from './model'
import { advance, delay, nextCue } from './play/advance'
import { costsOf } from './rules/costs'
import { deskOf } from './rules/desk'
import { get } from './rules/tables'
import { nov, opening, second } from './rules/time'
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
  expect(get(after(36), 'runs', 'R-2420')).toMatchObject({ state: 'done', results: 31 })
  expect(groups(after(45), opening + 45 * second)[0]!.at(-1)).toBe('A-323')
  expect(get(after(100), 'runs', 'R-2419')).toMatchObject({ state: 'yours', cost: 271 })
  expect(groups(after(100), opening + 100 * second)).toEqual([
    ['A-322', 'A-321', 'A-317', 'A-318', 'A-319', 'A-320', 'A-323', 'A-324'], ['R-2422'], ['R-2420', 'R-2423', 'R-2416', 'R-2414', 'R-2415', 'R-2412', 'R-2409'],
  ])
})

test('at 09:46 the booking system answers, and that run stays at work', () => {
  const at = nov(19, '09:46')
  expect(get(advance(start, at - 1), 'runs', 'R-2422').state).toBe('waiting')
  expect(get(advance(start, at), 'runs', 'R-2422')).toMatchObject({ state: 'working', line: 'Looking for later bookings', progress: { done: 0, of: 19 } })
  const end = advance(start, at + 600 * second)
  expect(get(end, 'runs', 'R-2422')).toMatchObject({ state: 'working', line: 'Working out each amount' })
  // Everything has an end.
  expect(end.cues).toEqual([])
})

test('a jump gives the same as waiting second by second', () => {
  let slow = start
  for (let at = 1; at <= 300; at++) slow = after(at, slow)
  expect(slow).toEqual(after(300))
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

test('held live updates rest and lose nothing', () => {
  expect(advance(start, opening + 600 * second, true)).toBe(start)
  const later = delay(start, 60 * second)
  expect(advance(later, opening + 60 * second)).toBe(later)
  expect(get(advance(later, opening + 65 * second), 'runs', 'R-2423').state).toBe('done')
})
