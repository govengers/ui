import { expect, test } from 'bun:test'
import { distance, type Box } from './look-distance'

const box = (kind: Box['kind'], x: number, y: number, width = 100, height = 20): Box => ({ kind, x, y, width, height })
const page = [box('text', 0, 0), box('text', 0, 30), box('rule', 0, 60), box('box', 0, 80, 300, 200)]

test('a look that only changes colours is no other look', () => {
  expect(distance(page, page)).toBe(0)
  expect(distance([], [])).toBe(0)
  expect(distance(page, page.map(each => ({ ...each, y: each.y + 3 })))).toBe(0)
})

test('another place, another size and another kind count, an extra box in front does not shift the rest', () => {
  expect(distance(page, page.map(each => ({ ...each, y: each.y + 10 })))).toBe(1)
  expect(distance(page, [page[0]!, page[1]!, { ...page[2]!, kind: 'box' }, page[3]!])).toBe(0.25)
  expect(distance(page, [box('text', 500, 0), ...page])).toBeCloseTo(1 / 9)
})

test('a box is the counterpart of one box only', () => {
  expect(distance([box('text', 0, 0), box('text', 1, 1)], [box('text', 0, 0)])).toBeCloseTo(1 / 3)
})
