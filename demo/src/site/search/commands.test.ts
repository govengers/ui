import { beforeAll, expect, test } from 'bun:test'
import { fit } from '../../../../ui/blocks/CommandPalette/palette'
import { samples } from '../../samples'
import { mockAppearance } from '../appearance.mock'

let commandsOf: typeof import('./commands').commandsOf
beforeAll(async () => {
  mockAppearance({ apps: samples.filter(({ id }) => id !== 'starter') })
  commandsOf = (await import('./commands')).commandsOf
})

test('an application is found by its kind and its name, not by a word of what it is about', () => {
  const found = (text: string): string[] => commandsOf(() => true).filter((command) => fit(command, text) > 0).map(({ id }) => id)
  expect([found('erp'), found('Stillage')]).toEqual([['app:erp'], ['app:erp']])
  expect(found('date')).toEqual([])
})
