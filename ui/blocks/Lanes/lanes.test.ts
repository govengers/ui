import { describe, expect, test } from 'bun:test'
import { givenBack, isWithin, linesOf, placed, rangeOf, stepTo, within, type LaneRow } from './lanes'
import { axisOf } from './axis'
import { drawnOf } from './drawn'
import { linkPath } from './links'
import { calendarOf, hour, momentOf } from './time'

const now = momentOf('2027-02-10') + 9 * hour
const rows: LaneRow[] = [
  { id: 'pilot', label: 'Pilot build', bars: [] },
  { id: 'board', label: 'Board rev C', parent: 'pilot', bars: [{ id: 'b1', label: 'Board rev C', start: '2027-01-11', end: '2027-02-12' }] },
  { id: 'build', label: 'Assembly', parent: 'pilot', bars: [{ id: 'b2', label: 'Assembly', start: '2027-02-15', end: '2027-02-26' }, { id: 'gate', label: 'Release for pilot', at: '2027-02-26' }] },
  { id: 'app', label: 'Installer app', bars: [{ id: 'a1', label: 'Pairing', start: '2027-01-11', end: '2027-02-26' }, { id: 'a2', label: 'Beta', start: '2027-02-20', end: '2027-03-26' }] },
  { id: 'lost', label: 'Without its parent', parent: 'gone', bars: [] },
]
const lines = (folded: string[] = []) => linesOf(rows, folded, (row) => row.bars.map((bar) => placed(bar, row.id, now)))

describe('rows', () => {
  test('a tree; a folded row shows the bars of what is in it, an open one from where to where they go', () => {
    expect(lines().map(({ row, level, open, items }) => [row.id, level, open, items.length])).toEqual([['pilot', 1, true, 0], ['board', 2, undefined, 1], ['build', 2, undefined, 2], ['app', 1, undefined, 2], ['lost', 1, undefined, 0]])
    expect(lines()[0]!.span).toEqual({ start: momentOf('2027-01-11'), end: momentOf('2027-02-26', true) })
    const [closed, next] = lines(['pilot'])
    expect([closed!.items.map(({ id }) => id), closed!.span, next!.row.id]).toEqual([['b1', 'b2', 'gate'], undefined, 'app'])
    expect(within(rows, 'pilot').map(({ id }) => id)).toEqual(['pilot', 'board', 'build'])
  })
  test('two bars at the same time need two lines', () => {
    expect(lines()[3]).toMatchObject({ tracks: 2 })
  })
  test('something without an end runs up to now, and what is given in days comes back in days', () => {
    const running = placed({ id: 'r', label: 'Run', start: now - hour }, 'x', now)
    expect([running.end, running.open, running.held]).toEqual([now, true, false])
    const bar = placed({ id: 'b', label: 'B', start: '2027-02-15', end: '2027-02-26' }, 'x', now)
    expect(givenBack(bar, { ...bar, start: momentOf('2027-02-22'), end: momentOf('2027-03-05', true) })).toEqual({ id: 'b', row: 'x', start: '2027-02-22', end: '2027-03-05' })
    const gate = placed({ id: 'g', label: 'G', at: '2027-02-26' }, 'x', now)
    expect(givenBack(gate, gate)).toEqual({ id: 'g', row: 'x', start: '2027-02-26', end: '2027-02-26' })
  })
  test('the range holds everything', () => {
    expect(rangeOf([{ start: 100, end: 200 }, { start: 150, end: 300 }], now, 0.1)).toEqual({ from: 80, to: 320 })
    expect(rangeOf([], now).to).toBeGreaterThan(now)
  })
})

test('marks on one spot, as in a closed row, have no name beside them, unless one says what is wrong', () => {
  const beside = (...marks: { text: string; problem?: string }[]): string[] => {
    const items = marks.map((mark, index) => placed({ id: `m${index}`, label: 'Delivery', at: '2027-02-10', early: true, ...mark }, 'x', now))
    const axis = axisOf({ scale: 'days', from: momentOf('2027-02-08'), to: momentOf('2027-02-20'), calendar: calendarOf() })
    return drawnOf({ items, trackOf: new Map(), axis, px: 40, rowLabel: '', textWidth: (text) => text.length * 6, extraOf: () => ({ text: '' }) }).map((drawn) => [drawn.beside, drawn.extra].filter(Boolean).join(' '))
  }
  expect(beside({ text: '48 pcs' })).toEqual(['48 pcs'])
  expect(beside({ text: '48 pcs' }, { text: '' })).toEqual(['48 pcs', ''])
  expect(beside({ text: '48 pcs' }, { text: '12 pcs' })).toEqual(['', ''])
  expect(beside({ text: '48 pcs' }, { text: 'PO-1', problem: 'too late' })).toEqual(['', 'PO-1 too late'])
})

test('what has no length and lies at the very start is shown, except a day that ended there', () => {
  const shown = { from: 0, to: 1000 }
  expect(isWithin({ start: 0, end: 0, days: false }, shown)).toBe(true)
  expect(isWithin({ start: 0, end: 0, days: true, early: true }, shown)).toBe(true)
  expect(isWithin({ start: 0, end: 0, days: true }, shown)).toBe(false)
  expect(isWithin({ start: -500, end: 0, days: false }, shown)).toBe(false)
})

describe('arrow keys', () => {
  const step = (row: string, item: string | undefined, key: string, ends = false, folded: string[] = []) => stepTo(lines(folded), { row, item }, key, ends)
  test('along a row: from its name through its bars and back', () => {
    expect(step('build', undefined, 'ArrowRight')).toEqual({ to: { row: 'build', item: 'b2' } })
    expect(step('build', 'b2', 'ArrowRight')).toEqual({ to: { row: 'build', item: 'gate' } })
    expect(step('build', 'gate', 'ArrowRight')).toEqual({ to: { row: 'build', item: 'gate' } })
    expect(step('build', 'b2', 'ArrowLeft')).toEqual({ to: { row: 'build' } })
    expect(step('build', undefined, 'End')).toEqual({ to: { row: 'build', item: 'gate' } })
  })
  test('left goes out: it closes a row, then to the one it is in; right opens', () => {
    expect(step('build', undefined, 'ArrowLeft')).toEqual({ to: { row: 'pilot' } })
    expect(step('pilot', undefined, 'ArrowLeft')).toEqual({ fold: 'pilot', open: false })
    expect(step('pilot', undefined, 'ArrowRight', false, ['pilot'])).toEqual({ fold: 'pilot', open: true })
    expect(step('app', undefined, 'ArrowLeft')).toBeUndefined()
  })
  test('up and down: among bars to the one that stands nearest', () => {
    expect(step('board', undefined, 'ArrowDown')).toEqual({ to: { row: 'build' } })
    expect(step('board', 'b1', 'ArrowDown')).toEqual({ to: { row: 'build', item: 'b2' } })
    expect(step('build', 'b2', 'ArrowDown')).toEqual({ to: { row: 'app', item: 'a2' } })
    expect(step('board', 'b1', 'ArrowUp')).toEqual({ to: { row: 'pilot', item: undefined } })
    expect(step('board', 'b1', 'End', true)).toEqual({ to: { row: 'lost' } })
  })
  test('a row that went away gives the place to the first', () => {
    expect(stepTo(lines(), { row: 'nowhere' }, 'ArrowDown', false)).toEqual({ to: { row: 'pilot' } })
  })
})

test('a link leaves at the foot of a bar, turns once where there is room, else goes back between the rows', () => {
  const box = (left: number, right: number, top: number) => ({ left, right, top, bottom: top + 20 })
  expect(linkPath(box(0, 100, 0), box(140, 200, 40))).toBe('M94 20V50H140')
  expect(linkPath(box(0, 100, 40), box(140, 200, 0))).toBe('M94 40V10H140')
  expect(linkPath(box(0, 100, 0), box(90, 200, 40))).toBe('M82 20V50H90')
  // The other one begins before the middle of it: back between the rows.
  expect(linkPath(box(0, 100, 0), box(40, 200, 40))).toBe('M50 20V25H32V50H40')
  // A short bar is left from its middle, and in one row the line is straight.
  expect(linkPath(box(96, 100, 0), box(140, 200, 40))).toBe('M98 20V50H140')
  expect(linkPath(box(0, 100, 0), box(140, 200, 0))).toBe('M100 10H140')
})

describe('what is written at a bar', () => {
  const axis = axisOf({ scale: 'days', from: momentOf('2027-02-01'), to: momentOf('2027-02-15'), calendar: calendarOf(undefined) })
  /** `px` for a day, 10 px for a letter; the second bar begins on the tenth. */
  const first = (item: Partial<LaneRow['bars'][number]>, extra: { text: string; wrong?: boolean }, px = 20) => {
    const items = [{ id: 'x', label: 'Tiles', start: '2027-02-02', end: '2027-02-02', ...item }, { id: 'y', label: 'Oven', start: '2027-02-10', end: '2027-02-12' }].map((bar) => placed(bar as LaneRow['bars'][number], 'row', now))
    const { icon, inside, beside, extra: said } = drawnOf({ items, trackOf: new Map(), axis, px, rowLabel: 'row', textWidth: (text) => text.length * 10, extraOf: ({ id }) => (id === 'x' ? extra : { text: '' }) })[0]!
    return { icon, inside, beside, said }
  }
  test('with room for one, the name comes before the date it had, and what is wrong before the name', () => {
    expect(first({}, { text: 'was 1 Feb' }, 30)).toMatchObject({ beside: 'Tiles', said: 'was 1 Feb' })
    expect(first({}, { text: 'was 1 Feb' })).toMatchObject({ beside: 'Tiles', said: '' })
    expect(first({}, { text: '3 days early', wrong: true })).toMatchObject({ beside: '', said: '3 days early' })
  })
  test('a mark that cannot be moved has its lock beside it, there is no room in it', () => {
    expect(first({ at: '2027-02-02', fixed: true } as never, { text: '' })).toMatchObject({ icon: 'lock', inside: '', beside: 'Tiles' })
  })
})
