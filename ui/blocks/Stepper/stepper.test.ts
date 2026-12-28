import { expect, test } from 'bun:test'
import { canOpen, stands, type StepItem } from './stepper'

test('canOpen: what was reached and is not closed behind one, never the step itself', () => {
  const step: StepItem = { key: 'a', title: 'A' }
  expect([0, 1, 2, 3].map((position) => canOpen(step, position, 1, 2))).toEqual([true, false, true, false])
  expect(canOpen({ ...step, locked: true }, 0, 1, 2)).toBe(false)
})

test('stands: at the side only where the names have no room over the fields and the page has some beside them', () => {
  expect([stands(4, 80), stands(6, 80), stands(7, 80), stands(7, 59), stands(9, 0)]).toEqual(['over', 'over', 'side', 'over', 'over'])
})
