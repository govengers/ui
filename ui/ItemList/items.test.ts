// The rules of an ItemList that need no page: who comes next, and which new rows would push others away.
import { expect, test } from 'bun:test'
import { heirOf, pushing } from './items'

const groups = [{ items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }, { items: [{ id: 'd' }, { id: 'e' }] }]
const all = (): boolean => true

test('a group is worked through first: the next in it, then the one before, then the next group', () => {
  expect(heirOf('b', groups, all)).toBe('c')
  expect(heirOf('c', groups, all)).toBe('b')
  expect(heirOf('c', groups, (id) => id === 'd' || id === 'e')).toBe('d')
  expect(heirOf('d', groups, (id) => id === 'a')).toBe('a')
  expect(heirOf('a', groups, () => false)).toBeUndefined()
  expect(heirOf('gone long ago', groups, all)).toBeUndefined()
})

test('only what comes before a row that is there waits; what is added at the end disturbs nobody', () => {
  const known = new Set(['a', 'b'])
  expect([...pushing(['new', 'a', 'b'], known)]).toEqual(['new'])
  expect([...pushing(['a', 'new', 'b', 'end'], known)]).toEqual(['new'])
  expect([...pushing(['a', 'b', 'end'], known)]).toEqual([])
  expect([...pushing(['x', 'y'], known)]).toEqual([])
})
