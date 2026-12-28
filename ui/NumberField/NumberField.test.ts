// How a quantity steps, and becomes whole packs.
import { expect, test } from 'bun:test'
import { gridOf, packed, stepped } from './steps'

test('steps stay inside the limits', () => {
  const grid = { by: 1, packs: false, min: 0, max: 3 }
  expect([stepped(2, 1, grid), stepped(3, 1, grid), stepped(0, -1, grid), stepped(1, 10, grid), stepped(120, 1, grid)]).toEqual([3, 3, 0, 3, 3])
  expect(stepped(0, -1, { by: 25, packs: false })).toBe(-25)
})

test('packs: from between two to the next whole one, and never a broken one at the limit', () => {
  const grid = gridOf(12, true, 0, 90)
  expect([grid.max, gridOf(12, true, 30).min, gridOf(12, false, 0, 90).max]).toEqual([84, 36, 90])
  expect([stepped(0, 1, grid), stepped(20, 1, grid), stepped(20, -1, grid), stepped(24, -1, grid), stepped(84, 1, grid), stepped(12, 10, grid)]).toEqual([12, 24, 12, 12, 84, 84])
  expect(stepped(0, 1, gridOf(12, true, 30))).toBe(36)
})

test('a typed quantity becomes at least that much, in whole packs', () => {
  const grid = gridOf(12, true)
  expect([packed(20, grid), packed(24, grid), packed(0, grid), packed(1, grid), packed(13, grid)]).toEqual([24, 24, 0, 12, 24])
  // Nobody who needs 89 gets 84 without being asked: what no pack covers stays and is refused.
  const bin = gridOf(12, true, 0, 90)
  expect([packed(80, bin), packed(89, bin), packed(130, bin), packed(-3, bin)]).toEqual([84, undefined, undefined, undefined])
})
