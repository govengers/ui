import { expect, test } from 'bun:test'
import { axisOf } from './axis'
import { drawnOf, type Drawn } from './drawn'
import { placed } from './lanes'
import { calendarOf } from './time'

const second = 1000
/** A run of 100 s over 1000 px: ten px for each second. */
const axis = axisOf({ scale: 'elapsed', from: 0, to: 100 * second, calendar: calendarOf() })
const drawn = (steps: readonly [from: number, long: number, state: 'done' | 'failed'][]): Drawn[] => drawnOf({
  items: steps.map(([from, long, state], index) => placed({ id: `s${index}`, label: 'Test', state, start: from * second, end: (from + long) * second }, 'tests', 0)),
  trackOf: new Map(), axis, px: 1000, rowLabel: 'Test', textWidth: (text) => text.length * 7, extraOf: () => ({ text: '' }),
})

test('steps of 11 and 13 px in one row are drawn the same, a long one and another state are not touched', () => {
  const thin = (steps: Parameters<typeof drawn>[0]): string[] => drawn(steps).filter((bar) => bar.thin).map((bar) => bar.id)
  expect(thin([[0, 1.3, 'failed'], [10, 1.4, 'failed']])).toEqual([])
  expect(thin([[0, 1.1, 'failed'], [10, 1.3, 'failed'], [20, 1.3, 'done'], [30, 6, 'failed']])).toEqual(['s0', 's1'])
})

test('an icon stands on a bar that holds it whole, else beside it', () => {
  expect(drawn([[0, 2.6, 'failed'], [10, 3.2, 'failed']]).map((bar) => bar.iconBeside)).toEqual([true, false])
})

test('a bar of two lines has less room around its name: the name that fits stays on it, with what is under it', () => {
  const bar = (detail?: string): Drawn => drawnOf({
    items: [placed({ id: 'a', label: 'MO-2211', ...(detail === undefined ? {} : { detail }), problem: 'waits', start: 0, end: 8.4 * second }, 'hall', 0)],
    trackOf: new Map(), axis, px: 1000, rowLabel: 'Assembly', textWidth: (text) => text.length * 8, extraOf: () => ({ text: '' }),
  })[0]!
  expect(bar()).toMatchObject({ inside: '', beside: 'MO-2211' })
  expect(bar('10 MT-900')).toMatchObject({ inside: 'MO-2211', beside: '', detail: '10 MT-900' })
})

test('where a name has no room its short form stands on the bar, alone, and a bar too small for that says nothing cut', () => {
  const bar = (long: number, brief?: string): Drawn => drawnOf({
    items: [placed({ id: 'a', label: 'MO-2211', detail: '10 MT-900', problem: 'waits', ...(brief === undefined ? {} : { brief }), start: 0, end: long * second }, 'hall', 0)],
    trackOf: new Map(), axis, px: 1000, rowLabel: 'Assembly', textWidth: (text) => text.length * 8, extraOf: () => ({ text: '' }),
  })[0]!
  expect(bar(9, '2211')).toMatchObject({ inside: 'MO-2211', brief: false, detail: '10 MT-900' })
  expect(bar(5, '2211')).toMatchObject({ inside: '2211', brief: true, beside: '', detail: '' })
  expect(bar(5)).toMatchObject({ brief: false })
  expect(bar(5).inside).not.toBe('2211')
  expect(bar(2, '2211')).toMatchObject({ brief: false })
  expect(bar(2, '2211').inside).not.toBe('2211')
})

test('a name without room behind its bar stands before it, where that is the first of its line and nothing comes into it', () => {
  const at = (items: readonly { id: string; start: number; after?: string[] }[]): string[] => drawnOf({
    items: items.map((item) => placed({ ...item, label: 'Watch the site', state: 'running', start: item.start * second, end: (item.start + 2) * second }, 'night', 0)),
    trackOf: new Map(), axis, px: 1000, rowLabel: 'Night watch', textWidth: (text) => text.length * 7, extraOf: () => ({ text: '' }),
  }).map((bar) => (bar.beside === '' ? '' : bar.ahead ? 'before' : 'behind'))
  expect(at([{ id: 'a', start: 40 }])).toEqual(['behind'])
  expect(at([{ id: 'a', start: 95 }])).toEqual(['before'])
  expect(at([{ id: 'a', start: 5 }, { id: 'b', start: 95 }])).toEqual(['behind', ''])
  expect(at([{ id: 'a', start: 95, after: ['x'] }])).toEqual([''])
})
