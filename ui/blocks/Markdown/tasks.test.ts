import { expect, test } from 'bun:test'
import { countTasks, setTask } from './tasks'

const text = '- [ ] a\n\n```\n- [ ] code\n```\n1. [x] b\n   - [ ] c'

test('a task is found by its number, code is not counted', () => {
  expect(setTask(text, 2, true)).toBe(text.replace(/\[ \] c$/, '[x] c'))
  expect(setTask(text, 1, false)).toBe(text.replace('[x] b', '[ ] b'))
  expect(setTask(text, 9, true)).toBe(text)
  expect(countTasks(text)).toEqual({ done: 1, total: 3 })
})
