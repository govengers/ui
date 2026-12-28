// What a Meter draws: every amount to scale, the limit where it is, nothing cut off without a word.
import { expect, test } from 'bun:test'
import { draw, placesOf } from './meter'

test('up to the limit the end of the bar is the limit', () => {
  expect(draw({ value: 30, limit: 40 })).toEqual({ limit: 100, is: { from: 0, to: 75 }, over: { from: 100, to: 100 }, change: { from: 75, to: 75 }, changeOver: { from: 100, to: 100 }, mark: undefined, runsOn: false, fixed: false })
})

test('beyond the limit the drawing grows and the limit moves in', () => {
  const { limit, is, over } = draw({ value: 50, limit: 40 })
  expect([limit, is, over]).toEqual([80, { from: 0, to: 80 }, { from: 80, to: 100 }])
})

test('a change is the part between now and then, more or less', () => {
  const more = draw({ value: 30, limit: 40, preview: 50 })
  expect([more.is, more.change, more.over, more.changeOver]).toEqual([{ from: 0, to: 60 }, { from: 60, to: 80 }, { from: 80, to: 80 }, { from: 80, to: 100 }])
  const less = draw({ value: 40, limit: 40, preview: 10 })
  expect([less.is, less.change]).toEqual([{ from: 0, to: 25 }, { from: 25, to: 100 }])
  const back = draw({ value: 50, limit: 40, preview: 45 })
  expect([back.is, back.change, back.over, back.changeOver]).toEqual([{ from: 0, to: 80 }, { from: 80, to: 80 }, { from: 80, to: 90 }, { from: 90, to: 100 }])
})

test('reach is one scale for a column: the limits stand under each other, whatever the values', () => {
  expect(draw({ value: 10, limit: 40, reach: 1.25 })).toMatchObject({ limit: 80, runsOn: false })
  expect(draw({ value: 50, limit: 40, reach: 1.25 })).toMatchObject({ limit: 80, over: { from: 80, to: 100 }, runsOn: false })
  expect(draw({ value: 100, limit: 40, reach: 1.25 })).toMatchObject({ limit: 80, over: { from: 80, to: 100 }, runsOn: true })
  expect(draw({ value: 30, limit: 40, preview: 60, reach: 1.25 })).toMatchObject({ limit: 80, changeOver: { from: 80, to: 100 }, runsOn: true })
  // A tick that has no place on the scale is not put at its end, and a limit of zero has no scale.
  expect(draw({ value: 10, limit: 40, reach: 1.25, mark: 60 }).mark).toBeUndefined()
  expect(draw({ value: 5, limit: 0, reach: 1.25 })).toMatchObject({ limit: 0, over: { from: 0, to: 100 } })
})

test('one hour more is seen: every part has 3px, and its neighbour gives way', () => {
  /** Percent of 300px, min and max as the browser reads them. */
  const px = (length: string, bar = 300): number => new Function('min', 'max', `return ${length.replace(/([\d.]+)%/g, `($1 * ${bar / 100})`).replaceAll('px', '')}`)(Math.min, Math.max) as number
  const wide = (measured: Parameters<typeof draw>[0]) => {
    const { line, tick, ...parts } = placesOf(draw(measured))
    return { ...Object.fromEntries(Object.entries(parts).map(([name, { from, to }]) => [name, Math.max(0, px(to) - px(from))])), line: px(line), end: px(parts.changeOver.to) } as Record<string, number>
  }
  expect(wide({ value: 120, limit: 120, preview: 121 })).toEqual({ is: 294, change: 0, over: 0, changeOver: 3, line: 294, end: 300 })
  expect(wide({ value: 121, limit: 120 })).toEqual({ is: 294, change: 0, over: 3, changeOver: 0, line: 294, end: 300 })
  expect(wide({ value: 119.9, limit: 120, preview: 120 })).toMatchObject({ is: 295, change: 3, line: 300 })
  expect(wide({ value: 0.1, limit: 120 })).toMatchObject({ is: 3, change: 0 })
  expect(wide({ value: 120.1, limit: 120, preview: 120.2 })).toMatchObject({ over: 3, changeOver: 3, line: 288, end: 300 })
  // With room behind it, the excess takes that and the limits stay under each other.
  expect(wide({ value: 121, limit: 120, reach: 1.25 })).toMatchObject({ over: 3, line: 240 })
  // Also in a narrow bar, whatever the others have over; what is nearly full does not touch the limit.
  const narrow = [{ value: 90 }, { value: 101 }, { value: 101, preview: 102 }, { value: 400 }].map(one => placesOf(draw({ ...one, limit: 100, reach: 1.1, mark: 50 })))
  expect(narrow.map(({ line, tick }) => [px(line, 96), px(tick!, 96)])).toEqual(Array.from({ length: 4 }, () => [84, 42]))
  expect(narrow.map(({ is, over, changeOver }) => [is, over, changeOver].map(({ from, to }) => Math.max(0, px(to, 96) - px(from, 96))))).toEqual([[expect.closeTo(75.6), 0, 0], [84, 3, 0], [84, 3, 3], [84, 9, 0]])
  // Nothing is nothing.
  expect(wide({ value: 0, limit: 120 })).toEqual({ is: 0, change: 0, over: 0, changeOver: 0, line: 300, end: 300 })
})

test('a mark beyond the value has its place too', () => {
  expect(draw({ value: 10, limit: 40, mark: 20 }).mark).toBe(50)
  expect(draw({ value: 10, limit: 40, mark: 50 })).toMatchObject({ limit: 80, mark: 100 })
})

test('zero, a credit and a limit of zero draw something true', () => {
  expect(draw({ value: 0, limit: 40 }).is).toEqual({ from: 0, to: 0 })
  expect(draw({ value: -12, limit: 40 }).is).toEqual({ from: 0, to: 0 })
  expect(draw({ value: 0, limit: 0 }).limit).toBe(100)
  expect(draw({ value: 5, limit: 0 })).toMatchObject({ limit: 0, over: { from: 0, to: 100 } })
})
