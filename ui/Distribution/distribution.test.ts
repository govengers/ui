// Where a value stands: its bin holds its own end, and what is beyond the axis has no place on it.
import { expect, test } from 'bun:test'
import { binOf, nearestLine, placeOf, placesOf } from './distribution'

const days = [1, 2, 3, 4, 5].map(to => ({ to }))
const ranges = [{ to: 7 }, { to: 14 }, { to: 30 }, { to: null }]

test('a bin holds its own end and not the one before', () => {
  expect([0, 1, 1.5, 2, 5].map(value => binOf(value, days))).toEqual([0, 0, 1, 1, 4])
  expect([14, 15, 400].map(value => binOf(value, ranges))).toEqual([1, 2, 3])
  // Before the axis begins, and what is no number, is in none: also not in the last one that has no end.
  expect([binOf(-1, ranges, 0), binOf(0, ranges, 0), binOf(Number.NaN, ranges, 0), placeOf(Number.NaN, ranges)]).toEqual([-1, 0, -1, undefined])
})

test('"within 3 days" is the end of the third bar', () => {
  expect(placeOf(3, days)).toBe(60)
  expect(placeOf(0, days)).toBe(0)
  expect(placeOf(4.25, days)).toBe(85)
})

test('bins of different lengths are equally wide, each with its own scale', () => {
  expect(placeOf(22, ranges)).toBe(62.5)
  expect(placeOf(3.5, ranges)).toBe(12.5)
  expect(placeOf(900, ranges)).toBe(87.5)
})

test('two lines in a last bin without an end are two, in their order', () => {
  expect(placesOf([90, 14, 31], ranges).map(place => place!.toFixed(1))).toEqual(['91.7', '50.0', '83.3'])
  expect(placesOf([90, 7], ranges)).toEqual([87.5, 25])
  expect(placesOf([6, Number.NaN], days)).toEqual([undefined, undefined])
})

test('beyond an axis that ends there is no place, before it is its start', () => {
  expect([binOf(6, days), placeOf(6, days)]).toEqual([-1, undefined])
  expect(placeOf(2, [{ to: 10 }], 4)).toBe(0)
})

test('a count steps aside from the line nearest to the middle of its bin, also from one at the edge', () => {
  // Six bins, lines at the end of the second and two thirds into the fourth.
  const places = [(2 / 6) * 100, (3.75 / 6) * 100]
  const near = [1, 2, 3].map(index => nearestLine(index, places, 6)!)
  for (const [index, expected] of [1, 0, 0.75].entries()) expect(near[index]).toBeCloseTo(expected)
  expect(nearestLine(0, [], 6)).toBeUndefined()
})

test('whether the bars stand or lie is asked of the piece: the lines are a container of their own, and narrower', async () => {
  const css = await Bun.file(new URL('./Distribution.css', import.meta.url)).text()
  expect([...css.matchAll(/@container ([\w-]*)/g)].map(match => match[1])).toEqual(['ui-distribution', 'ui-distribution', 'ui-distribution'])
})
