import { expect, test } from 'bun:test'
import { fileName, plan } from './look'

test('plan makes every combination, fileName one safe name each', () => {
  const shots = plan(['/ui/Button', 'app/ledger/'], [1280, 390], ['light', 'dark'], ['neutral'])
  expect(shots).toHaveLength(8)
  const names = shots.map(fileName)
  expect(new Set(names).size).toBe(8)
  expect(names[0]).toBe('ui-Button.neutral.light.1280.png')
  expect(names.every(name => /^[\w.-]+$/.test(name))).toBe(true)
  expect(fileName({ path: '', width: 390, theme: 'dark', look: 'soft' })).toBe('home.soft.dark.390.png')
})
