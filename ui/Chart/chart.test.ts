import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { labelled, segmentsOf, stepOf, ticks } from './chart'

describe('ticks', () => {
  test('start at 0, end at or above the highest value, in round steps', () => {
    expect(ticks(9)).toEqual([0, 2, 4, 6, 8, 10])
    expect(ticks(100)).toEqual([0, 20, 40, 60, 80, 100])
    expect(ticks(11_200)).toEqual([0, 2500, 5000, 7500, 10_000, 12_500])
    expect(ticks(1.4)).toEqual([0, 0.5, 1, 1.5])
    expect(ticks(0.3)).toEqual([0, 0.1, 0.2, 0.3])
  })
  test('whole counts never get a fraction, large ones keep their round step', () => {
    expect(ticks(1, true)).toEqual([0, 1])
    expect(ticks(3, true)).toEqual([0, 1, 2, 3])
    expect(ticks(12, true)).toEqual([0, 5, 10, 15])
    expect(ticks(120, true)).toEqual([0, 25, 50, 75, 100, 125])
  })
  test('nothing above 0 still has a scale to divide by', () => {
    for (const max of [0, -3, Number.NaN, Number.POSITIVE_INFINITY]) expect(ticks(max, true)).toEqual([0, 1])
  })
  test('every scale has two to six values and holds its maximum', () => {
    for (let max = 0.01; max < 1e7; max *= 1.37) {
      const scale = ticks(max)
      expect(scale.length).toBeGreaterThanOrEqual(2)
      expect(scale.length).toBeLessThanOrEqual(6)
      expect(scale.at(-1)! * (1 + 1e-9)).toBeGreaterThanOrEqual(max)
    }
  })
})

test('labelled takes every category while they fit, then evenly spaced ones', () => {
  expect(labelled(0, 8)).toEqual([])
  expect(labelled(7, 8)).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(labelled(7, 4)).toEqual([0, 2, 4, 6])
  expect(labelled(30, 8)).toEqual([0, 4, 8, 12, 16, 20, 24, 28])
  expect(labelled(12, 8)).toEqual([0, 2, 4, 6, 8, 10])
  expect(labelled(31, 4)).toEqual([3, 11, 19, 27])
  for (let count = 1; count <= 90; count++) for (const max of [4, 8]) expect(labelled(count, max).length).toBeLessThanOrEqual(max)
})

test('segmentsOf breaks at a missing value and keeps 0 and a lone value', () => {
  expect(segmentsOf([null, 1, 0, null, undefined, 4])).toEqual([[{ index: 1, value: 1 }, { index: 2, value: 0 }], [{ index: 5, value: 4 }]])
  expect(segmentsOf([null, null])).toEqual([])
})

test('stepOf moves by one, by a page and to the ends, and stops there', () => {
  expect(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].map(key => stepOf(key, 10, 30))).toEqual([11, 11, 9, 9])
  expect(['PageUp', 'PageDown', 'Home', 'End'].map(key => stepOf(key, 10, 30))).toEqual([13, 7, 0, 29])
  expect(stepOf('ArrowRight', 29, 30)).toBe(29)
  expect(stepOf('PageDown', 1, 30)).toBe(0)
  expect(stepOf('Tab', 10, 30)).toBeUndefined()
})

// jsdom lays nothing out, so what a browser probe found is held here by its declarations.
test('the stylesheet: no ground under a read bar, stacks that shrink into the plot, long names that break', () => {
  const css = readFileSync(join(import.meta.dir, 'Chart.css'), 'utf8')
  const rule = (selector: string) => css.split('\n').find(line => line.startsWith(`${selector} {`)) ?? ''
  expect(rule('.ui-chart[data-type="bar"] .ui-chart__cursor')).toContain('border-inline')
  expect(rule('.ui-chart[data-type="bar"] .ui-chart__cursor')).not.toContain('background')
  expect(rule('.ui-chart__bar')).toContain('flex: 0 1 auto')
  expect(rule('.ui-chart')).toContain('overflow-wrap: anywhere')
})
