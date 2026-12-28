// How a quantity steps, and becomes whole packs.
import { expect, test } from 'bun:test'
import { packed, stepped } from './steps'

test('steps stay inside the limits', () => {
  const grid = { by: 1, packs: false, min: 0, max: 3 }
  expect([stepped(2, 1, grid), stepped(3, 1, grid), stepped(0, -1, grid), stepped(1, 10, grid), stepped(120, 1, grid)]).toEqual([3, 3, 0, 3, 3])
  expect(stepped(0, -1, { by: 25, packs: false })).toBe(-25)
})

test('packs: from between two to the next whole one, and never a broken one at the limit', () => {
  const grid = { by: 12, packs: true, min: 0, max: 90 }
  expect([stepped(0, 1, grid), stepped(20, 1, grid), stepped(20, -1, grid), stepped(24, -1, grid), stepped(84, 1, grid), stepped(12, 10, grid)]).toEqual([12, 24, 12, 12, 84, 84])
  expect(stepped(0, 1, { ...grid, min: 30 })).toBe(36)
})

test('a typed quantity becomes at least that much, in whole packs', () => {
  expect([packed(20, 12), packed(24, 12), packed(0, 12), packed(89, 12, 90), packed(1, 12), packed(130, 12, 90)]).toEqual([24, 24, 0, 84, 12, 130])
})
