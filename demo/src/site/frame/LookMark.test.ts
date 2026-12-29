import { expect, test } from 'bun:test'
import { lookColours } from 'virtual:catalog'
import { looks } from '../../looks'

test('the small picture of a look shows where one is as the look does: a word on a plate, or the word alone', () => {
  for (const { preset } of looks) {
    const { nav, current, here } = lookColours[preset]!
    expect([preset, here === current]).toEqual([preset, false])
    expect([preset, here === nav]).toEqual([preset, false])
  }
  const plated = looks.filter(({ preset }) => lookColours[preset]!.current !== lookColours[preset]!.nav).map(({ preset }) => preset)
  expect(plated).not.toContain('neutral')
  expect(plated).toContain('soft')
  expect(lookColours['neutral']!.here).toBe(lookColours['neutral']!.accent)
})
