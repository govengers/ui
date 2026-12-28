import { afterEach, expect, test } from 'bun:test'
import { effectScope } from 'vue'
import { useMedia, usePhone } from './media'

const { matchMedia } = globalThis
afterEach(() => { globalThis.matchMedia = matchMedia })

test('it follows the query and lets go of it with its scope', () => {
  const listeners = new Set<() => void>()
  const media = { matches: false, addEventListener: (_: string, listener: () => void) => listeners.add(listener), removeEventListener: (_: string, listener: () => void) => listeners.delete(listener) }
  const asked: string[] = []
  globalThis.matchMedia = ((query: string) => { asked.push(query); return media }) as never
  const scope = effectScope()
  const [wide, phone] = scope.run(() => [useMedia('(min-width: 60rem)'), usePhone()])!
  expect(asked).toEqual(['(min-width: 60rem)', '(max-width: 48rem)'])
  expect([wide.value, phone.value]).toEqual([false, false])
  media.matches = true
  for (const told of listeners) told()
  expect([wide.value, phone.value]).toEqual([true, true])
  scope.stop()
  expect(listeners.size).toBe(0)
})
