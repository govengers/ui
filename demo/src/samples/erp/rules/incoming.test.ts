// What a delivery is needed for, and where it finds room.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { momentOf, provideSample, type SampleContext } from '../../sample'
import type { State } from '../data/model'
import { seedTables } from '../data/seed'
import { hangsOn, layOut, placesFor, reachOf, spread } from './incoming'

const now = '2027-01-12T08:10'
let state: State
beforeAll(() => {
  provideSample({ entry: { now } } as unknown as SampleContext)
  state = seedTables(momentOf(now))
})
afterAll(() => provideSample(undefined))
const order = (id: string) => state.purchases.find((each) => each.id === id)!

describe('what hangs on a purchase order', () => {
  test('the test tables wait for the castors that stand at the gate', () => {
    expect(hangsOn(state, order('PO-3318')).map(({ order: id, op, until }) => [id, op, until !== null])).toEqual([['MO-2211', 'assemble', true], ['MO-2217', 'assemble', false]])
  })
  test('nobody waits for the tube that is bought for its price', () => {
    expect(hangsOn(state, order('PO-3325'))).toEqual([])
    const { before, after, lasts } = reachOf(state, order('PO-3325'), 'TU-6060')
    expect(after.at(-1)! - before.at(-1)!).toBe(600)
    expect(lasts).toBeGreaterThan(20)
  })
})

describe('the way into the racks', () => {
  test('one place that holds them all, else what fits with their own kind and the rest beside it', () => {
    expect(spread(state.bins, 'CS-125', 60)).toEqual({ puts: [{ bin: 'A-05-1', quantity: 60 }], over: 0 })
    expect(spread(state.bins, 'TP-1500', 20)).toEqual({ puts: [{ bin: 'B-01-1', quantity: 11 }, { bin: 'B-01-2', quantity: 9 }], over: 0 })
  })
  test('a chosen place comes first', () => {
    expect(spread(state.bins, 'TP-1500', 20, ['B-01-2']).puts[0]).toEqual({ bin: 'B-01-2', quantity: 16 })
  })
  test('damaged ones never lie with the good ones, and two lines never share a place', () => {
    const laid = layOut(state.bins, [{ item: 'FK-8', good: 90, bad: 10, chosen: [] }, { item: 'LF-M10', good: 200, bad: 0, chosen: [] }])
    const all = laid.flatMap(({ good, bad }) => [...good, ...bad].map((put) => put.bin))
    expect(new Set(all).size).toBe(all.length)
    expect(laid.map((line) => line.over)).toEqual([0, 0])
  })
  test('what waits to be looked at lies alone: laid to another lot it would go out with that one', () => {
    const bins = [...state.bins, { id: 'A-05-4', item: 'CS-125', quantity: 4, capacity: 90, warehouse: 'hall2' as const, state: 'inspection' as const, lot: 'PO-3301' }]
    const { puts } = spread(bins, 'CS-125', 6, [], 'inspection')
    expect(puts.map(({ bin }) => bins.some((each) => each.id === bin))).toEqual([false])
    expect(placesFor(bins, 'CS-125', [], 'inspection').some(({ id }) => id === 'A-05-4')).toBe(false)
  })
  test('more than the hall holds is said, not put on the floor', () => {
    expect(spread(state.bins, 'TP-1500', 5_000).over).toBeGreaterThan(0)
  })
  test('the places to choose from have room and are not taken', () => {
    const places = placesFor(state.bins, 'CS-125', ['A-05-2'])
    expect(places[0]).toEqual({ id: 'A-05-1', room: 90, empty: false })
    expect(places.some(({ id }) => id === 'A-05-2')).toBe(false)
    expect(places.every(({ room }) => room > 0)).toBe(true)
  })
})
