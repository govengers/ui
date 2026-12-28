import { expect, test } from 'bun:test'
import { canOpen, type StepItem } from './stepper'

test('canOpen: what was reached and is not closed behind one, never the step itself', () => {
  const step: StepItem = { key: 'a', title: 'A' }
  expect([0, 1, 2, 3].map((position) => canOpen(step, position, 1, 2))).toEqual([true, false, true, false])
  expect(canOpen({ ...step, locked: true }, 0, 1, 2)).toBe(false)
})
