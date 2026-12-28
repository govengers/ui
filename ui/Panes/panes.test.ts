// The sums behind Panes: what stands beside what in a width, and how wide each part is.
import { expect, test } from 'bun:test'
import { measureOf, roomOf, widthsOf } from './panes'

test('three panes stand side by side where their first sizes fit, then the side one lies over, then one at a time', () => {
  const sizes = { list: 20, side: 22 }
  expect([90, 70, 69.9, 48, 47.9, 24].map((width) => roomOf(width, 28, sizes, 'side'))).toEqual(['wide', 'wide', 'medium', 'medium', 'narrow', 'narrow'])
  expect([50, 49.9].map((width) => roomOf(width, 28, sizes, 'list'))).toEqual(['medium', 'narrow'])
})

test('two panes have no width between, unless the list may lie over the main one', () => {
  expect([48, 47.9].map((width) => roomOf(width, 28, { list: 20 }, 'side'))).toEqual(['wide', 'narrow'])
  expect([48, 47.9, 27.9].map((width) => roomOf(width, 28, { list: 20 }, 'list'))).toEqual(['wide', 'medium', 'narrow'])
})

test('not laid out yet, all of them are there', () => {
  expect(roomOf(0, 28, { list: 20, side: 22 }, 'side')).toBe('wide')
  expect(widthsOf(0, 28, [{ name: 'list', want: 20, min: 14, max: 32 }])).toEqual({ list: 20, side: 0 })
})

test('a width stays within its limits, and the main one keeps its least: the last gives way first', () => {
  const list = { name: 'list' as const, min: 14, max: 32 }
  const side = { name: 'side' as const, min: 16, max: 36 }
  expect(widthsOf(100, 28, [{ ...list, want: 50 }, { ...side, want: 5 }])).toEqual({ list: 32, side: 16 })
  expect(widthsOf(72, 28, [{ ...list, want: 24 }, { ...side, want: 30 }])).toEqual({ list: 24, side: 20 })
  expect(widthsOf(60, 28, [{ ...list, want: 24 }, { ...side, want: 30 }])).toEqual({ list: 16, side: 16 })
})

test('a size outside the usual limits moves them', () => {
  expect(measureOf('list', { label: 'Layers', size: 12 })).toEqual({ size: 12, min: 12, max: 32 })
  expect(measureOf('side', { label: 'Preview', size: 40 })).toEqual({ size: 40, min: 16, max: 40 })
})
