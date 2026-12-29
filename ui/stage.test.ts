import { expect, test } from 'bun:test'
import { isOpen, stageOf } from './stage'

test('what nobody has said is production', () => {
  expect(stageOf(undefined, undefined)).toBe('prod')
  expect(stageOf(false, 'test')).toBe('prod')
  expect(stageOf(false, 'dev')).toBe('dev')
  expect(stageOf(true, undefined)).toBe('dev')
})

test('a tool for developers is in production for administrators at most, and only where the project says so', () => {
  expect([isOpen('dev', true, 'dev'), isOpen('dev', true, 'prod')]).toEqual([true, false])
  expect([isOpen('admins', false, 'dev'), isOpen('admins', false, 'prod'), isOpen('admins', true, 'prod')]).toEqual([true, false, true])
  expect([isOpen(false, true, 'dev'), isOpen(false, true, 'prod')]).toEqual([false, false])
})
