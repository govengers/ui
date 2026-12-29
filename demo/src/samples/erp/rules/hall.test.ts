// The rules of the hall: what may go out to it, what can wait when a day is too full, and where an
// operation could go. The figures are those of the opening state.
import { describe, expect, test } from 'bun:test'
import { bomOf, itemOf } from '../data/catalogue'
import { frames } from '../data/frames'
import type { State } from '../data/model'
import { seedTables } from '../data/seed'
import { moveOperation, releaseProduction } from '../commands/planning'
import { loadOf, sum } from './plan'
import { latestFor, nextAt, notReleasable, optionsFor, reliefFor } from './hall'

const opening = (): State => seedTables(new Date('2027-01-12T08:10').getTime())
const orderIn = (state: State, id: string) => state.production.find((order) => order.id === id)!
const over = (state: State) => loadOf(state).filter((cell) => cell.hours > cell.capacity)

test('the lengths of the cut list add up to the tube of the parts list', () => {
  for (const [item, frame] of Object.entries(frames)) {
    const tube = bomOf(item).find((line) => itemOf(line.part).unit === 'm')!
    expect([item, sum(frame.cuts, (cut) => cut.pieces * cut.length) / 1000]).toEqual([item, tube.per])
  }
})

describe('releasing', () => {
  test('two days ahead, once, and only with the parts for the saw', () => {
    const state = opening()
    const why = (id: string) => notReleasable(state, orderIn(state, id))?.reason
    expect([why('MO-2209'), why('MO-2211')]).toEqual([undefined, undefined])
    expect([why('MO-2207'), why('MO-2212')]).toEqual(['released', 'tooSoon'])
  })
  test('several at once are all released, or none', () => {
    const { state } = releaseProduction(opening(), { ids: ['MO-2209', 'MO-2211'] })
    expect(['MO-2209', 'MO-2211'].map((id) => orderIn(state, id).released)).toEqual([true, true])
    expect(state.production.map(({ id }) => id)).toEqual(opening().production.map(({ id }) => id))
    const refused = opening()
    expect(() => releaseProduction(refused, { ids: ['MO-2209', 'MO-2212'] })).toThrow()
    expect(refused).toEqual(opening())
  })
})

describe('a day that is too full', () => {
  test('what is made for stock waits first, on the next day that has room', () => {
    // Welding of MO-2213 on the 22nd, where MO-2216 stands already: 25.5 of 16 h.
    const state = moveOperation(opening(), { id: 'MO-2213', op: 'weld', day: 8 }).state
    const cell = over(state).find((each) => each.op === 'weld')!
    expect([cell.day, cell.hours, cell.capacity]).toEqual([8, 25.5, 16])
    const relief = reliefFor(state, cell)!
    expect(relief).toMatchObject({ order: 'MO-2216', spare: null })
    const after = moveOperation(state, { id: relief.order, op: 'weld', day: relief.day }).state
    expect(loadOf(after).find((each) => each.op === 'weld' && each.day === relief.day)!.hours).toBe(relief.hours)
    expect(over(after)).toEqual([])
  })
  test('the opening plan has none', () => {
    expect(over(opening())).toEqual([])
  })
})

test('the days an operation could go to say what that does to the day, to what follows and to the customer', () => {
  const state = opening()
  const options = optionsFor(state, orderIn(state, 'MO-2207'), 'assemble')
  expect(options.every((option) => option.day > orderIn(state, 'MO-2207').day.coat)).toBe(true)
  const later = options.find((option) => option.day === 5)!
  expect(later).toMatchObject({ hours: 21.4, capacity: 24, follows: [{ op: 'pack', day: 6 }], late: 7 })
})

test('an order at the end of the plan can be put off as well, as far as the plan goes', () => {
  const state = opening()
  const last = orderIn(state, 'MO-2218')
  const days = (op: 'saw' | 'pack', order = last) => optionsFor(state, order, op).map((option) => option.day)
  // Four days before its own, and those after it.
  expect(days('saw')).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
  expect(days('pack', { ...last, day: { ...last.day, pack: 18 } })).toEqual([14, 15, 16, 17, 18, 19, 20])
  expect(latestFor('saw')).toBe(16)
})

test('who comes to a work centre next', () => {
  const state = opening()
  expect([nextAt(state, 'saw', orderIn(state, 'MO-2207'))?.id, nextAt(state, 'pack', orderIn(state, 'MO-2218'))?.id]).toEqual(['MO-2209', undefined])
})
