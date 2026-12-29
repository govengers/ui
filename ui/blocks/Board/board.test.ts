import { describe, expect, test } from 'bun:test'
import { aim, entries, group, neighbour, numbersApart, place, rankBetween, rankStep, resolve, sameSpot, settle, standing, step, type Lift, counted, fill, tally } from './board'

interface Task { id: string; status: string; rank: number }
const task = (id: string, status: string, rank: number): Task => ({ id, status, rank })
const columns = [{ key: 'todo', label: 'To do' }, { key: 'doing', label: 'Doing' }, { key: 'done', label: 'Done' }]
const rankOf = (item: Task) => item.rank

describe('numbersApart', () => {
  test('keeps a number in one piece, but none that is wider than a card', () => {
    expect(numbersApart('Waits for FW-214, a two-day job')).toEqual(['Waits for ', 'FW-214', ', a two-day job'])
    const long = `See ${'AB12-'.repeat(8)}77 first`
    expect(numbersApart(long)).toEqual([long])
  })
})

describe('the count of a column', () => {
  const say = (key: string, named: object): string => `${key} ${JSON.stringify(named)}`
  test('with a limit says all that stand there, also what a filter hides, and at the limit that it is full', () => {
    const column = { key: 'review', label: 'In review', limit: 3, hidden: 2 }
    expect([tally(2, column, false), fill(2, column), fill(1, column), fill(0, column)]).toEqual(['4/3', 'over', 'full', undefined])
    expect([2, 1, 0].map((count) => counted(say, count, column, false))).toEqual(['ui.cardCountOver {"n":4,"limit":3}', 'ui.cardCountFull {"n":3,"limit":3}', 'ui.cardCountLimit {"n":2,"limit":3}'])
  })
  test('without one it says what is seen', () => {
    const column = { key: 'todo', label: 'To do', hidden: 2 }
    expect([tally(2, column, false), fill(2, column)]).toEqual(['2', undefined])
  })
})

describe('group', () => {
  test('sorts by rank, ties by id, drops unknown columns, keeps empty ones', () => {
    const grouped = group([task('b', 'todo', 2), task('a', 'todo', 2), task('c', 'todo', 1), task('x', 'archived', 0)], columns, (item) => item.status, rankOf)
    expect(grouped.get('todo')?.map((item) => item.id)).toEqual(['c', 'a', 'b'])
    expect(grouped.get('done')).toEqual([])
    expect([...grouped.keys()]).toEqual(['todo', 'doing', 'done'])
  })
})

describe('settle', () => {
  test('where the order is the list\'s, a card comes after all that stand before it there', () => {
    const list = [task('a', 'todo', 0), task('b', 'doing', 1), task('c', 'todo', 2), task('d', 'todo', 3)]
    const todo = list.filter((item) => item.status === 'todo')
    expect(settle(todo, list[1]!, 'todo', rankOf)).toEqual({ column: 'todo', index: 1 })
    expect(settle(todo, list[3]!, 'todo', rankOf)).toEqual({ column: 'todo', index: 2 })
  })
})

describe('rankBetween and place', () => {
  test('ranks between, above, below and alone', () => {
    expect(rankBetween(undefined, undefined)).toBe(rankStep)
    expect(rankBetween(10, undefined)).toBe(10 + rankStep)
    expect(rankBetween(undefined, 10)).toBe(10 - rankStep)
    expect(rankBetween(1, 2)).toBe(1.5)
  })

  const todo = [task('a', 'todo', 1), task('b', 'todo', 2), task('c', 'todo', 3)]
  test('a move down in its own column skips itself', () => {
    expect(place(todo, 'a', { column: 'todo', index: 1 }, rankOf)).toEqual({ column: 'todo', index: 1, before: 'b', after: 'c', rank: 2.5 })
  })
  test('to the end and to the top', () => {
    expect(place(todo, 'x', { column: 'todo', index: 3 }, rankOf)).toMatchObject({ before: 'c', after: undefined, rank: 3 + rankStep })
    expect(place(todo, 'x', { column: 'todo', index: 0 }, rankOf)).toMatchObject({ before: undefined, after: 'a', rank: 1 - rankStep })
  })
  test('behind the last card that is loaded it stays before all that are not', () => {
    const at = (index: number, end: number, cards = todo) => place(cards, 'x', { column: 'todo', index }, rankOf, end).rank
    // Cards that are not loaded have a rank of 10 or more, or of 3 or more.
    expect([at(3, 10), at(3, 3), at(1, 10), at(0, 10, [])]).toEqual([6.5, 4, 1.5, 10 - rankStep])
  })
  test('clamps an index past the end', () => {
    expect(place(todo, 'a', { column: 'todo', index: 9 }, rankOf).index).toBe(2)
  })
})

describe('aim and resolve', () => {
  const todo = [task('a', 'todo', 1), task('b', 'todo', 2), task('l', 'todo', 3), task('c', 'todo', 4)]
  const pushed = (...cards: Task[]): Task[] => [...cards, ...todo].sort((left, right) => left.rank - right.rank)
  test('aim names the neighbours among the other cards', () => {
    expect(aim(todo, 'l', { column: 'todo', index: 1 })).toEqual({ column: 'todo', index: 1, before: 'a', after: 'b' })
    expect(aim(todo, 'l', { column: 'todo', index: 9 })).toEqual({ column: 'todo', index: 3, before: 'c', after: undefined })
  })
  test('a card put above keeps the spot under the same neighbour', () => {
    const target = aim(todo, 'l', { column: 'todo', index: 3 })
    expect(resolve(pushed(task('x', 'todo', 0)), 'l', target)).toMatchObject({ index: 4, before: 'c', after: undefined })
    expect(resolve(pushed(task('x', 'todo', 1.5)), 'l', aim(todo, 'l', { column: 'todo', index: 1 }))).toMatchObject({ index: 1, before: 'a', after: 'x' })
  })
  test('the top stays the top', () => {
    expect(resolve(pushed(task('x', 'todo', 0)), 'l', aim(todo, 'l', { column: 'todo', index: 0 }))).toMatchObject({ index: 0, after: 'x' })
  })
  test('a neighbour gone: next to the other one, else the index', () => {
    const target = aim(todo, 'l', { column: 'todo', index: 2 })
    expect(resolve(todo.filter((card) => card.id !== 'b'), 'l', target)).toMatchObject({ index: 1, before: 'a', after: 'c' })
    expect(resolve([task('y', 'todo', 1)], 'l', target)).toMatchObject({ index: 1, before: 'y', after: undefined })
  })
})

describe('step', () => {
  const counts = new Map([['todo', 2], ['doing', 0], ['done', 5]])
  const lift = (column: string, index: number): Lift => ({ id: 'a', to: { column, index, before: undefined, after: undefined }, mode: 'keyboard' })
  const keys = ['todo', 'doing', 'done']
  test('up and down stay in the column and clamp', () => {
    expect(step(keys, counts, lift('todo', 0), 'ArrowUp')).toEqual({ column: 'todo', index: 0 })
    expect(step(keys, counts, lift('todo', 2), 'ArrowDown')).toEqual({ column: 'todo', index: 2 })
    expect(step(keys, counts, lift('done', 1), 'End')).toEqual({ column: 'done', index: 5 })
  })
  test('left and right change column and clamp the index', () => {
    expect(step(keys, counts, lift('todo', 2), 'ArrowRight')).toEqual({ column: 'doing', index: 0 })
    expect(step(keys, counts, lift('todo', 1), 'ArrowLeft')).toEqual({ column: 'todo', index: 1 })
  })
  test('other keys do not move', () => {
    expect(step(keys, counts, lift('todo', 0), 'x')).toBeUndefined()
    expect(sameSpot({ column: 'a', index: 1 }, { column: 'a', index: 1 })).toBe(true)
  })
})

describe('entries', () => {
  const cards = [task('a', 'todo', 1), task('b', 'todo', 2), task('c', 'todo', 3)]
  const shape = (list: ReturnType<typeof entries<Task>>) => list.map((entry) => (entry.kind === 'placeholder' ? '_' : entry.origin ? `(${entry.item.id})` : entry.item.id)).join('')
  const lift = (mode: Lift['mode'], column: string, index: number): Lift => ({ id: 'b', to: { column, index, before: undefined, after: undefined }, mode })

  test('no lift renders the cards', () => {
    expect(shape(entries(cards, 'todo', null, undefined))).toBe('abc')
  })
  test('keyboard moves the card itself', () => {
    expect(shape(entries(cards, 'todo', lift('keyboard', 'todo', 2), cards[1]))).toBe('acb')
    expect(shape(entries(cards, 'todo', lift('keyboard', 'doing', 0), cards[1]))).toBe('ac')
    expect(shape(entries([], 'doing', lift('keyboard', 'doing', 0), cards[1]))).toBe('b')
  })
  test('pointer keeps the origin in place and adds the placeholder', () => {
    expect(shape(entries(cards, 'todo', lift('pointer', 'todo', 2), cards[1]))).toBe('a(b)c_')
    expect(shape(entries(cards, 'todo', lift('pointer', 'todo', 0), cards[1]))).toBe('_a(b)c')
    expect(shape(entries(cards, 'todo', lift('pointer', 'doing', 0), cards[1]))).toBe('a(b)c')
    expect(shape(entries([], 'doing', lift('pointer', 'doing', 0), cards[1]))).toBe('_')
  })
})

describe('neighbour', () => {
  const drawn = [['a', 'b', 'c'], [], ['x'], ['y', 'z']]
  test('up and down in the column, across past an empty one to the same height or the last card', () => {
    expect(neighbour(drawn, 'a', 'ArrowDown')).toBe('b')
    expect(neighbour(drawn, 'c', 'ArrowDown')).toBeUndefined()
    expect(neighbour(drawn, 'c', 'ArrowRight')).toBe('x')
    expect(neighbour(drawn, 'z', 'ArrowLeft')).toBe('x')
    expect(neighbour(drawn, 'z', 'ArrowRight')).toBeUndefined()
    expect(neighbour(drawn, 'b', 'End')).toBe('c')
    expect(neighbour(drawn, 'b', 'Enter')).toBeUndefined()
  })
})

describe('standing', () => {
  test('the lifted card counts where it is aimed, not where it was', () => {
    const grouped = group([task('a', 'todo', 1), task('b', 'todo', 2), task('c', 'doing', 1)], columns, (item) => item.status, rankOf)
    const lifted = grouped.get('todo')![0]!
    const now = standing(grouped, { id: 'a', to: { column: 'doing', index: 0, before: undefined, after: 'c' }, mode: 'pointer' }, lifted)
    expect([...now].map(([key, cards]) => [key, cards.length])).toEqual([['todo', 1], ['doing', 2], ['done', 0]])
    expect(standing(grouped, null, undefined)).toBe(grouped)
  })
})
