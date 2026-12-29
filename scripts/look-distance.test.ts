import { expect, test } from 'bun:test'
import { distance, reading, type Box } from './look-distance'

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

test('in whatever order the boxes come, as many as can be have a counterpart', () => {
  const [a, b] = [[box('text', 4, 0), box('text', 0, 0)], [box('text', 0, 0), box('text', 8, 0)]]
  expect([distance(a, b), distance(a, [...b].reverse()), distance([...a].reverse(), b), distance(b, a)]).toEqual([0, 0, 0, 0])
})

test('a box is the counterpart of one box only', () => {
  expect(distance([box('text', 0, 0), box('text', 1, 1)], [box('text', 0, 0)])).toBeCloseTo(1 / 3)
})

test('the same blocks one after the other are one page, wherever they stand', () => {
  const said = (...words: string[]): Box[] => words.map((says, at) => ({ ...box('text', at * 7, at * 30), says }))
  const one = said('3 orders to ship', 'Hofladen Meierkamp', 'Ship', '25 orders', 'Largest customers')
  expect(reading(one, one.map(each => ({ ...each, x: each.x + 400, y: each.y * 2 })))).toBe(0)
  expect(reading(one, said('Revenue', 'January', 'February'))).toBe(1)
  // What moved away is counted, and what stands in only one of them.
  expect(reading(one, said('25 orders', '3 orders to ship', 'Hofladen Meierkamp', 'Ship', 'Largest customers'))).toBeCloseTo(0.2)
  expect(reading(one, said('3 orders to ship', 'Hofladen Meierkamp', 'Ship'))).toBeCloseTo(0.25)
  // The navigation says the same in every look and is left out.
  expect(reading([...one, box('text', 0, 0)], one)).toBe(0)
  expect(reading([], [])).toBe(0)
})
