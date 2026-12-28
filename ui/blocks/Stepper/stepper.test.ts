import { expect, test } from 'bun:test'
import { canOpen, stands, type StepItem } from './stepper'

test('canOpen: what was reached and is not closed behind one, never the step itself', () => {
  const steps = (more: Partial<StepItem>[] = []): StepItem[] => ['a', 'b', 'c', 'd'].map((key, position) => ({ key, title: key, ...more[position] }))
  const open = (all: StepItem[]): boolean[] => all.map((_, position) => canOpen(all, position, 1, 2))
  expect(open(steps())).toEqual([true, false, true, false])
  expect(open(steps([{ locked: true }]))).toEqual([false, false, true, false])
  // Leaving it does something of its own: that is said on its Button, not in the list.
  expect(open(steps([{}, { continueLabel: 'Start export' }]))).toEqual([true, false, false, false])
})

test('stands: at the side only where the names have no room over the fields and the page has some beside them', () => {
  expect([stands(4, 80), stands(6, 80), stands(7, 80), stands(7, 59), stands(9, 0)]).toEqual(['over', 'over', 'side', 'over', 'over'])
})
