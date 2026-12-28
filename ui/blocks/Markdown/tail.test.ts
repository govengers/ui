import { expect, test } from 'bun:test'
import { closeTail } from './tail'

test('an open mark at the end is closed, one that has only begun is held back', () => {
  expect(closeTail('It is **very')).toBe('It is **very**')
  expect(closeTail('It is **very** good')).toBe('It is **very** good')
  expect(closeTail('It is **')).toBe('It is ')
  expect(closeTail('It is *so')).toBe('It is *so*')
  expect(closeTail('Run `bun te')).toBe('Run `bun te`')
  expect(closeTail('* one\n* two')).toBe('* one\n* two')
})

test('half a link shows its words only', () => {
  expect(closeTail('See [the pla')).toBe('See the pla')
  expect(closeTail('See [the plan](https://exa')).toBe('See the plan')
  expect(closeTail('See [the plan](/a) now')).toBe('See [the plan](/a) now')
})

test('the first line of a table waits for the second', () => {
  expect(closeTail('Here:\n\n| a | b |')).toBe('Here:\n\n')
  expect(closeTail('Here:\n\n| a | b |\n|---|--')).toBe('Here:\n\n| a | b |\n|---|--')
})

test('nothing is touched inside a code block or before the last block', () => {
  expect(closeTail('```\na ** b')).toBe('```\na ** b')
  expect(closeTail('a **b\n\nc')).toBe('a **b\n\nc')
})
