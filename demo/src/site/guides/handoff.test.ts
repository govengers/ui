import { expect, mock, test } from 'bun:test'
import { looks } from '../../looks'

// The looks derived from a brand, which Vite collects.
await mock.module('../../presets', () => ({ brandLooks: [] }))
const { handoff } = await import('./handoff')

const look = looks.find(({ preset }) => preset === 'ledger')!

test('an agent is told when the colour it gets is too faint, and which one is not', () => {
  const css = ':root { --ui-accent: #55aaaa; }'
  expect(handoff(look, { css, density: 'comfortable' })).not.toContain('contrast check')
  const told = handoff(look, { css, density: 'comfortable', faint: { count: 3, better: '#2a7f7f' } })
  expect(told).toContain('3 contrast checks fail')
  expect(told).toContain('#2a7f7f')
  // Without tokens of its own there is nothing that could be faint.
  expect(handoff(look, { density: 'compact', faint: { count: 3 } })).not.toContain('contrast check')
  expect(handoff(look, { density: 'compact' })).toContain('data-density="compact" on <html> in index.html')
})
