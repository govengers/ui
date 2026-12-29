import { describe, expect, test } from 'bun:test'
import { cellKey, cellsOf, due, legible, nameless, reachOf, roomWith, scaleOf, stepped, stopsOf, sumOf, unplanned, walk, type LoadItem, type LoadPeriod, type LoadRow } from './load'

const periods: LoadPeriod[] = [{ key: 'w6', label: 'This week', now: true }, { key: 'w7', label: 'Next week' }]
const rows: LoadRow[] = [{ id: 'tom', label: 'Tomasz', capacity: 4 }, { id: 'leyla', label: 'Leyla', capacity: { w6: 4, w7: 0 } }, { id: 'jonas', label: 'Jonas', capacity: 4 }]
const items: LoadItem[] = [
  { id: 'a', label: 'A', amount: 3, row: 'tom', period: 'w6' }, { id: 'b', label: 'B', amount: 1, row: 'tom', period: 'w6', state: 'done' }, { id: 'c', label: 'C', amount: 2, row: 'tom', period: 'w6' },
  { id: 'd', label: 'D', amount: 2, row: 'leyla', period: 'w7' }, { id: 'e', label: 'E', amount: 2, row: 'jonas', period: 'w6' }, { id: 'f', label: 'F', amount: 5 },
]
const at = (cells: ReturnType<typeof cellsOf>, row: string, period: string) => cells.get(cellKey(row, period))!

describe('what stands in a cell', () => {
  test('one behind the other, what is done first, and so much of the last beyond the line', () => {
    const cell = at(cellsOf({ rows, periods, items }), 'tom', 'w6')
    expect(cell.parts.map(({ item, at: from, size, over }) => [item.id, from, size, over])).toEqual([['b', 0, 1, 0], ['a', 1, 3, 0], ['c', 4, 2, 2]])
    expect([cell.load, cell.capacity]).toEqual([6, 4])
  })
  test('somebody who is away can do nothing: all of it is too much', () => {
    expect(at(cellsOf({ rows, periods, items }), 'leyla', 'w7')).toMatchObject({ capacity: 0, load: 2, parts: [{ over: 2 }] })
  })
  test('a move that is not made yet: gone here, there it comes, and both sums say it', () => {
    const cells = cellsOf({ rows, periods, items, moves: [{ id: 'c', from: { row: 'tom', period: 'w6' }, to: { row: 'jonas', period: 'w6' } }] })
    expect(at(cells, 'tom', 'w6')).toMatchObject({ load: 4, was: 6, goes: [{ id: 'c' }] })
    expect(at(cells, 'jonas', 'w6')).toMatchObject({ load: 4, was: 2, parts: [{ comes: false, at: 0 }, { comes: true, at: 2 }] })
  })
  test('what was put there stands behind what was there: it is the one that is too much', () => {
    const more: LoadItem[] = [{ id: 'x', label: 'X', amount: 3, row: 'jonas', period: 'w6' }, ...items]
    const order = (arrived?: ReadonlyMap<string, string>) => at(cellsOf({ rows, periods, items: more, ...(arrived ? { arrived } : {}) }), 'jonas', 'w6').parts.map(({ item, over }) => [item.id, over])
    expect(order()).toEqual([['x', 0], ['e', 1]])
    expect(order(new Map([['x', cellKey('jonas', 'w6')]]))).toEqual([['e', 0], ['x', 1]])
    // Since then it went elsewhere and came back by itself: it has the place the list gives it.
    expect(order(new Map([['x', cellKey('tom', 'w7')]]))).toEqual([['x', 0], ['e', 1]])
  })
  test('what has no amount yet stands behind all that has one, and before what would come', () => {
    const more: LoadItem[] = [{ id: 'x', label: 'X', amount: 0, row: 'tom', period: 'w6' }, ...items]
    const parts = at(cellsOf({ rows, periods, items: more, moves: [{ id: 'e', from: { row: 'jonas', period: 'w6' }, to: { row: 'tom', period: 'w6' } }] }), 'tom', 'w6').parts
    expect(parts.slice(-2).map(({ item, at: from, size }) => [item.id, from, size])).toEqual([['x', 6, 0], ['e', 6, 2]])
  })
  test('back to where it was is no move; out of the plan it stands with what is not planned', () => {
    const home = { row: 'tom', period: 'w6' }
    expect(at(cellsOf({ rows, periods, items, moves: [{ id: 'c', from: home, to: home }] }), 'tom', 'w6')).toMatchObject({ goes: [], load: 6 })
    expect(unplanned(items).map(({ id }) => id)).toEqual(['f'])
    expect(unplanned(items, [{ id: 'c', from: home, to: null }, { id: 'f', from: null, to: home }]).map(({ id }) => id)).toEqual(['c'])
  })
  test('tenths add up to tenths', () => {
    const tenths = [2.4, 4.4, 0.1, 0.2].map((amount, index) => ({ id: String(index), label: '', amount, row: 'tom', period: 'w6' }))
    expect(at(cellsOf({ rows, periods, items: tenths }), 'tom', 'w6').load).toBe(7.1)
  })
})

test('one scale for all: room behind the line, and one far too full cell does not press the others flat', () => {
  expect(reachOf(cellsOf({ rows, periods, items }).values())).toBe(6)
  expect(reachOf(cellsOf({ rows, periods, items: [] }).values())).toBe(5)
  expect(reachOf(cellsOf({ rows, periods, items: [{ id: 'x', label: '', amount: 8, row: 'tom', period: 'w6' }] }).values())).toBe(8)
  expect(reachOf(cellsOf({ rows, periods, items: [{ id: 'x', label: '', amount: 40, row: 'tom', period: 'w6' }] }).values())).toBe(10)
  expect(reachOf(cellsOf({ rows: [{ id: 'x', label: '', capacity: 0 }], periods, items: [] }).values())).toBe(1)
})
test('up to the line always to scale; what goes beyond the strip is pressed together behind it', () => {
  const fits = scaleOf(8, 4, 7)
  expect([0, 4, 6].map(fits)).toEqual([0, 0.5, 0.75])
  const full = scaleOf(8, 4, 20)
  expect([0, 4, 12, 20].map(full)).toEqual([0, 0.5, 0.75, 1])
  expect([0, 10].map(scaleOf(10, 0, 10))).toEqual([0, 1])
})
test('a thing too short for its number takes room from its longer neighbour, behind the line from what is free there', () => {
  const need = { before: 0.2, behind: 0.25 }
  const near = (ends: number[]): number[] => ends.map((end) => Math.round(end * 1000) / 1000)
  // The sum ends where it did, and what lends stays the longer one and has room for its own.
  expect(near(legible([0, 0.4, 0.5], [need, need], 0.6))).toEqual([0, 0.3, 0.5])
  expect(near(legible([0, 0.1, 0.5, 0.8], [need, need, need], 0.8))).toEqual([0, 0.2, 0.5, 0.8])
  expect(near(legible([0, 0.24, 0.34], [need, need], 0.6))).toEqual([0, 0.24, 0.34])
  // Not from one that the line cuts: how much of it is too much is what it says.
  expect(near(legible([0, 0.1, 0.7], [need, need], 0.5))).toEqual([0, 0.1, 0.7])
  // Cut by the line, most of it behind; and what comes after it goes on.
  expect(near(legible([0, 0.3, 0.5, 0.6], [need, need, need], 0.35))).toEqual([0, 0.3, 0.6, 0.85])
  expect(near(legible([0, 0.4, 0.95, 1], [need, need, need], 0.35))).toEqual([0, 0.4, 0.95, 1])
  // One nobody has an amount for, or whose name is long, asks for nothing.
  expect(legible([0, 0.4, 0.4], [need, { before: 0, behind: 0 }], 0.6)).toEqual([0, 0.4, 0.4])
})

test('which are too short for their number is asked of the longer side of the line, and never of one that asks for nothing', () => {
  const need = { least: 0.1 }
  expect(nameless([0, 0.05, 0.2, 0.28], [need, need, need], 0.5)).toEqual([0, 2])
  // The line leaves too little before it, and enough behind it; or on neither side.
  expect(nameless([0, 0.05, 0.2], [{ least: 0 }, need], 0.08)).toEqual([])
  expect(nameless([0, 0.16], [need], 0.08)).toEqual([0])
})

test('sums, and what is left for a thing where it stands and elsewhere', () => {
  const cells = cellsOf({ rows, periods, items })
  expect(sumOf(cells.values(), (cell) => cell.period === 'w6')).toEqual({ load: 8, capacity: 12 })
  expect([roomWith(items[2]!, at(cells, 'tom', 'w6')), roomWith(items[2]!, at(cells, 'jonas', 'w6')), roomWith(items[2]!, at(cells, 'leyla', 'w7'))]).toEqual([-2, 0, -4])
})
test('a proposal is counted from where a thing stands now; what is gone, held or there already is none of it', () => {
  const [tom, jonas] = [{ row: 'tom', period: 'w6' }, { row: 'jonas', period: 'w6' }]
  const known = new Map(items.map((item) => [item.id, item]))
  // C was proposed when it still stood with Leyla; B is done, E is there, X was deleted.
  const moves = due([{ id: 'c', from: { row: 'leyla', period: 'w6' }, to: jonas }, { id: 'b', from: tom, to: jonas }, { id: 'e', from: tom, to: jonas }, { id: 'x', from: tom, to: jonas }], known)
  expect(moves).toEqual([{ id: 'c', from: tom, to: jonas }])
  const cells = cellsOf({ rows, periods, items, moves })
  expect([at(cells, 'tom', 'w6').load, at(cells, 'jonas', 'w6').load, at(cells, 'leyla', 'w6').load]).toEqual([4, 4, 0])
})

describe('by keys', () => {
  const stops = stopsOf(rows, periods, cellsOf({ rows, periods, items }), unplanned(items))
  test('along a row through its periods, down to the nearest in time, and to what is not planned', () => {
    expect(['ArrowRight', 'ArrowDown', 'End', 'Home'].map((key) => walk(stops, 'a', key, false))).toEqual(['c', 'd', 'c', 'b'])
    expect(walk(stops, 'd', 'ArrowDown', false)).toBe('e')
    expect(walk(stops, 'e', 'ArrowDown', false)).toBe('f')
    expect(walk(stops, 'f', 'ArrowDown', false)).toBeUndefined()
    expect([walk(stops, 'e', 'Home', true), walk(stops, 'a', 'End', true)]).toEqual(['b', 'f'])
  })
  test('a row nobody could read is left out: its things are not on the page', () => {
    const broken = rows.map((row) => (row.id === 'tom' ? { ...row, error: 'Not read.' } : row))
    expect(stopsOf(broken, periods, cellsOf({ rows, periods, items }), []).map(({ row }) => row)).toEqual(['leyla', 'jonas', null])
  })
  test('rows with nothing in them are stepped over', () => {
    const sparse = stopsOf(rows, periods, cellsOf({ rows, periods, items: items.filter(({ id }) => id !== 'd') }), [])
    expect(walk(sparse, 'a', 'ArrowDown', false)).toBe('e')
  })
  test('a lifted thing goes through rows and periods, stays inside, and leaves the plan below the last row', () => {
    const all = { rows, periods, tray: true }
    expect(stepped({ row: 'tom', period: 'w6' }, 'ArrowDown', all)).toEqual({ row: 'leyla', period: 'w6' })
    expect(stepped({ row: 'tom', period: 'w6' }, 'ArrowUp', all)).toEqual({ row: 'tom', period: 'w6' })
    expect(stepped({ row: 'tom', period: 'w7' }, 'ArrowRight', all)).toEqual({ row: 'tom', period: 'w7' })
    expect(stepped({ row: 'jonas', period: 'w7' }, 'ArrowDown', all)).toBeNull()
    expect(stepped({ row: 'jonas', period: 'w7' }, 'ArrowDown', { ...all, tray: false })).toEqual({ row: 'jonas', period: 'w7' })
    expect(stepped(null, 'ArrowUp', all)).toEqual({ row: 'jonas', period: 'w6' })
    expect(stepped({ row: 'tom', period: 'w6' }, 'x', all)).toBeUndefined()
  })
})
