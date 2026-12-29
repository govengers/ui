import { expect, test } from 'bun:test'
import { arrivals, follows, stays } from './moves'

const keys = (count: number, from = 0): number[] => Array.from({ length: count }, (_, index) => from + index)

test('an insert, a delete, a new order and the same rows follow', () => {
  expect(follows(['a', 'b'], ['new', 'a', 'b'])).toBe(true)
  expect(follows(['a', 'b', 'c'], ['a', 'c'])).toBe(true)
  expect(follows(['a', 'b', 'c'], ['c', 'b', 'a'])).toBe(true)
  expect(follows(['a'], ['a'])).toBe(true)
})

test('a first load, an emptied list and another page do not', () => {
  expect(follows([], ['a'])).toBe(false)
  expect(follows(['a'], [])).toBe(false)
  expect(follows(keys(25), keys(25, 25))).toBe(false)
})

test('at least half of the longer list must stay, in both directions', () => {
  expect(follows(keys(4), keys(2))).toBe(true)
  expect(follows(keys(5), keys(2))).toBe(false)
  expect(follows(keys(2), keys(4))).toBe(true)
  expect(follows(keys(2), keys(5))).toBe(false)
})

test('up to 50 rows follow, 51 on either side do not', () => {
  expect(follows(keys(49), keys(50))).toBe(true)
  expect(follows(keys(50), keys(51))).toBe(false)
  expect(follows(keys(51), keys(50))).toBe(false)
})

test('a list that grew is the same one, however long; another filter brings another', () => {
  expect(stays(keys(50), keys(51))).toBe(true)
  expect(stays(keys(250), keys(500))).toBe(true)
  expect(stays(keys(12), keys(500))).toBe(false)
  expect(stays([], keys(5))).toBe(false)
})

test('what arrived is a row in a list that stays, not the one that comes up at its end', () => {
  expect(arrivals(['a', 'b', 'c'], ['x', 'a', 'b', 'c'])).toEqual(['x'])
  expect(arrivals(['a', 'b', 'c'], ['a', 'b', 'c', 'x'])).toEqual(['x'])
  // A full page: the new one pushes the last one off, a deleted one lets the next one up.
  expect(arrivals(['a', 'b', 'c'], ['x', 'a', 'b'])).toEqual(['x'])
  expect(arrivals(['a', 'b', 'c'], ['a', 'c', 'd'])).toEqual([])
  expect(arrivals(['a', 'b', 'c'], ['d', 'e', 'f'])).toEqual([])
  // The first one of an empty list is somebody's own; a first load brings more.
  expect(arrivals([], ['a'])).toEqual(['a'])
  expect(arrivals([], ['a', 'b'])).toEqual([])
})

test('the row of the next page that comes a moment after two were deleted has not arrived, one more than went has', () => {
  expect(arrivals(['a', 'b', 'c'], ['a', 'b', 'c', 'x', 'y'], 2)).toEqual([])
  expect(arrivals(['a', 'b', 'c'], ['a', 'x', 'b', 'c'], 1)).toEqual(['x'])
  expect(arrivals(['a', 'b', 'c'], ['a', 'b', 'c', 'x', 'y'], 1)).toEqual(['x', 'y'])
})
