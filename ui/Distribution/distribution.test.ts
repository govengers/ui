// Where a value stands: its bin holds its own end, and what is beyond the axis has no place on it.
import { expect, test } from 'bun:test'
import { binOf, placeOf } from './distribution'

const days = [1, 2, 3, 4, 5].map(to => ({ to }))
const ranges = [{ to: 7 }, { to: 14 }, { to: 30 }, { to: null }]

test('a bin holds its own end and not the one before', () => {
  expect([0, 1, 1.5, 2, 5].map(value => binOf(value, days))).toEqual([0, 0, 1, 1, 4])
  expect([14, 15, 400].map(value => binOf(value, ranges))).toEqual([1, 2, 3])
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

test('beyond an axis that ends there is no place, before it is its start', () => {
  expect([binOf(6, days), placeOf(6, days)]).toEqual([-1, undefined])
  expect(placeOf(2, [{ to: 10 }], 4)).toBe(0)
})
