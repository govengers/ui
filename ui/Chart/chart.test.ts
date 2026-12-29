import { describe, expect, test } from 'bun:test'
import { apart, drawnSeries, fitting, labelled, segmentsOf, spanOf, stacksOf, stepOf, sumsOf, ticks, type ChartSeries } from './chart'
import { moved } from './glide'

const series = (key: string, values: (number | null)[], more: Partial<ChartSeries> = {}): ChartSeries => ({ key, label: key, values, ...more })

describe('ticks', () => {
  test('start at 0, end at or above the highest value, in round steps', () => {
    expect(ticks(9)).toEqual([0, 2, 4, 6, 8, 10])
    expect(ticks(100)).toEqual([0, 20, 40, 60, 80, 100])
    expect(ticks(11_200)).toEqual([0, 2500, 5000, 7500, 10_000, 12_500])
    expect(ticks(0.3)).toEqual([0, 0.1, 0.2, 0.3])
  })
  test('whole counts never get a fraction, large ones keep their round step', () => {
    expect(ticks(1, { whole: true })).toEqual([0, 1])
    expect(ticks(3, { whole: true })).toEqual([0, 1, 2, 3])
    expect(ticks(12, { whole: true })).toEqual([0, 5, 10, 15])
  })
  test('0 stands among them when values lie below it', () => {
    expect(ticks(42_180, { low: -54_610 })).toEqual([-75_000, -50_000, -25_000, 0, 25_000, 50_000])
    expect(ticks(-3, { low: -20 })).toEqual([-20, -15, -10, -5, 0])
    expect(ticks(48, { low: -29, most: 3 })).toEqual([-50, 0, 50])
  })
  test('a fit leaves 0 out, also for one flat line', () => {
    expect(ticks(1.738, { low: 1.612, fit: true })).toEqual([1.6, 1.65, 1.7, 1.75])
    const flat = ticks(80, { low: 80, fit: true })
    expect(flat[0]!).toBeLessThan(80)
    expect(flat.at(-1)!).toBeGreaterThan(80)
  })
  test('nothing to draw still has a scale to divide by', () => {
    for (const max of [0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) expect(ticks(max, { whole: true })).toEqual([0, 1])
  })
  test('every scale holds its values in at most the steps allowed', () => {
    for (let high = 0.01; high < 1e7; high *= 1.37) for (const low of [0, -high / 7, -high, -high * 5]) for (const most of [3, 5]) {
      const scale = ticks(high, { low, most })
      expect(scale).toContain(0)
      expect(scale.length).toBeLessThanOrEqual(most + 1)
      expect(scale.at(-1)! * (1 + 1e-9)).toBeGreaterThanOrEqual(high)
      expect(scale[0]! * (1 + 1e-9)).toBeLessThanOrEqual(low)
    }
  })
})

test('labelled names the first and the last category and leaves out what would stand too close', () => {
  expect(labelled(0, 8)).toEqual([])
  expect(labelled(1, 8)).toEqual([0])
  expect(labelled(7, 8)).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(labelled(30, 8)).toEqual([0, 5, 10, 15, 20, 25, 29])
  expect(labelled(12, 8)).toEqual([0, 2, 4, 6, 8, 11])
  for (let count = 2; count <= 90; count++) for (const max of [2, 4, 8, 16]) {
    const indices = labelled(count, max)
    expect(indices.length).toBeLessThanOrEqual(max)
    expect([indices[0], indices.at(-1)]).toEqual([0, count - 1])
  }
})

test('the last label ends with the plot: the one before it has room beside all of it, or goes', () => {
  // "Oct 21" two days before "Oct 23" in a chart of 21 rem: they stood in each other.
  expect(labelled(12, fitting(18, 6))).toEqual([0, 3, 6, 11])
  expect(labelled(12, fitting(24, 6))).toEqual([0, 3, 6, 9, 11])
})

test('a marked category has its label, and the neighbours it would touch lose theirs', () => {
  expect(labelled(28, 4, [23])).toEqual([0, 9, 23])
  expect(labelled(28, 10, [23])).toEqual([0, 3, 6, 9, 12, 15, 18, 23, 27])
  expect(labelled(12, 12, [8])).toEqual(labelled(12, 12))
  // Today and the last day of a cycle both have it where both have room: on a phone about four labels fit.
  expect(labelled(12, 4.24, [8, 11])).toEqual([0, 4, 8, 11])
  // "Wed 10" two days before "Fri 12": on a phone of 390 px beside each other, on one of 320 px today alone.
  expect([labelled(10, fitting(18, 6), [7, 9]), labelled(10, fitting(15, 6), [7, 9])]).toEqual([[0, 3, 7, 9], [0, 3, 7]])
  // Of two that touch the first one named has it; what is no category marks nothing.
  expect(labelled(30, 8, [15, 16, -1, 30])).toEqual(labelled(30, 8))
})

test('a sum with a missing part is not known, one that has not begun yet is no part of it', () => {
  expect(sumsOf([series('a', [4, null, 6, null]), series('b', [1, 2, 0, 3])], 4)).toEqual([5, null, 6, null])
  expect(sumsOf([series('a', [4, 5, 6]), series('new', [null, null, 3]), series('empty', [])], 3)).toEqual([4, 5, 9])
  expect(sumsOf([series('empty', [null])], 1)).toEqual([null])
  expect(spanOf(series('a', [null, 1, null, 2, null]), 5)).toEqual({ first: 1, last: 3 })
  expect(spanOf(series('a', [null]), 1)).toBeUndefined()
})

describe('drawnSeries', () => {
  test('one series takes the look\'s chart colour, several the slots in order; a tone given stays', () => {
    expect(drawnSeries([series('a', [])], 'bar')[0]).toMatchObject({ tone: 'main', draw: 'bar', dashed: false })
    expect(drawnSeries([series('a', []), series('b', [], { tone: 'danger' }), series('c', [])], 'line').map(entry => entry.tone)).toEqual([1, 'danger', 3])
  })
  test('a comparison is grey, counts for no slot, and is a line over bars or their outline', () => {
    const [now, before, plan] = drawnSeries([series('now', []), series('before', [], { compare: 'line' }), series('plan', [], { compare: 'outline' })], 'bar')
    expect(now).toMatchObject({ tone: 'main', draw: 'bar' })
    expect(before).toMatchObject({ tone: 'quiet', draw: 'line' })
    expect(plan).toMatchObject({ tone: 'quiet', draw: 'bar' })
    // Lines have no outline: it stays a thin line.
    expect(drawnSeries([series('plan', [], { compare: 'outline' })], 'area')[0]!.draw).toBe('line')
  })
  test('lines of tones 4 to 6 are dashed unless told otherwise, bars never', () => {
    const five = [1, 2, 3, 4, 5].map(slot => series(`s${slot}`, [], slot === 5 ? { dashed: false } : {}))
    expect(drawnSeries(five, 'line').map(entry => entry.dashed)).toEqual([false, false, false, true, false])
    expect(drawnSeries(five, 'bar').some(entry => entry.dashed)).toBe(false)
  })
})

test('stacksOf keeps what is below zero on its own side, side by side each stands on the line', () => {
  const bars = drawnSeries([series('a', [4, -2, null]), series('b', [3, -5, 1]), series('now', [9, 9, 9], { compare: 'outline' })], 'bar')
  expect([...stacksOf(bars, 3)]).toEqual([
    ['a', [{ from: 0, to: 4 }, { from: 0, to: -2 }, null]],
    ['b', [{ from: 4, to: 7 }, { from: -2, to: -7 }, { from: 0, to: 1 }]],
    ['now', [{ from: 0, to: 9 }, { from: 0, to: 9 }, { from: 0, to: 9 }]],
  ])
  expect(stacksOf(bars, 3, true).get('b')).toEqual([{ from: 0, to: 3 }, { from: 0, to: -5 }, { from: 0, to: 1 }])
})

test('segmentsOf breaks at a missing value and keeps 0 and a lone value', () => {
  expect(segmentsOf([null, 1, 0, null, undefined, 4])).toEqual([[{ index: 1, value: 1 }, { index: 2, value: 0 }], [{ index: 5, value: 4 }]])
  expect(segmentsOf([null, Number.NaN])).toEqual([])
})

test('apart keeps labels a line from each other and inside the plot, in the browser\'s arithmetic', () => {
  expect(apart([20])).toEqual(['min(20%, 100%)'])
  expect(apart([20, 21])).toEqual(['min(20%, 100% - 1 * 1lh)', 'min(max(21%, min(20%, 100% - 1 * 1lh) + 1lh), 100%)'])
})

test('stepOf moves by one, by a page and to the ends, and stops there', () => {
  expect(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].map(key => stepOf(key, 10, 30))).toEqual([11, 11, 9, 9])
  expect(['PageUp', 'PageDown', 'Home', 'End'].map(key => stepOf(key, 10, 30))).toEqual([13, 7, 0, 29])
  expect(stepOf('ArrowRight', 29, 30)).toBe(29)
  expect(stepOf('PageDown', 1, 30)).toBe(0)
  expect(stepOf('Tab', 10, 30)).toBeUndefined()
})

test('moved: a window that went on slides, the same categories glide, another month is another picture', () => {
  const days = (first: number, length = 14) => Array.from({ length }, (_, index) => `d${first + index}`)
  expect(moved(days(1), days(1))).toBe(0)
  expect(moved(days(1), days(2))).toBe(1)
  expect(moved(days(4), days(1))).toBe(-3)
  expect(moved(days(1, 13), days(1, 14))).toBe(0)
  expect(moved(days(1), days(30))).toBeUndefined()
  expect(moved(days(1, 30), days(24, 7))).toBeUndefined()
  expect(moved([], days(1))).toBeUndefined()
})

test('in a contrast theme the key beside a name shows the pattern of its mark', async () => {
  const [marks, key] = await Promise.all(['ChartMarks.css', 'Chart.key.css'].map(name => Bun.file(`${import.meta.dir}/${name}`).text())) as [string, string]
  for (const css of [marks, key]) expect(css).toContain('background: var(--_fill)')
  const dashed = [...marks.matchAll(/__line\[data-tone="(\d)"\]/g)].map(match => match[1])
  expect(dashed).toEqual(['3', '5', '6'])
  for (const tone of dashed) expect(key).toContain(`[data-tone="${tone}"]`)
})
