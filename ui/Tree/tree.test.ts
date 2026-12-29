// The rows behind a Tree: what stands there open, closed, being read and empty; the way to a node; who comes after it.
import { expect, test } from 'bun:test'
import { heirOf, rowsOf, wayTo, type TreeNode } from './tree'

const nodes: TreeNode[] = [
  { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1', children: [{ id: 'a11', label: 'A11' }] }, { id: 'a2', label: 'A2' }] },
  { id: 'b', label: 'B', late: true },
  { id: 'c', label: 'C', children: [] },
]
const shape = (open: string[], more: Partial<Parameters<typeof rowsOf>[1]> = {}) => rowsOf(nodes, { open: new Set(open), ...more }).map((row) => `${row.level} ${row.key}`)

test('what is open shows what is in it, however deep, and what is closed does not', () => {
  expect(shape([])).toEqual(['1 a', '1 b', '1 c'])
  expect(shape(['a'])).toEqual(['1 a', '2 a1', '2 a2', '1 b', '1 c'])
  expect(shape(['a', 'a1'])).toEqual(['1 a', '2 a1', '3 a11', '2 a2', '1 b', '1 c'])
  // Open inside something closed: it is remembered, not shown.
  expect(shape(['a1'])).toEqual(['1 a', '1 b', '1 c'])
})

test('a row knows its place among those beside it, and whether it can be opened', () => {
  const rows = rowsOf(nodes, { open: new Set(['a']) }).flatMap((row) => (row.kind === 'node' ? [[row.key, row.place, row.of, row.opens, row.open, row.parent]] : []))
  expect(rows).toEqual([['a', 1, 3, true, true, null], ['a1', 1, 2, true, false, 'a'], ['a2', 2, 2, false, false, 'a'], ['b', 2, 3, true, false, null], ['c', 3, 3, false, false, null]])
})

test('late, failed, empty and new ones have a row of their own', () => {
  expect(shape(['b'], { reading: new Map([['b', 'wait']]) })).toEqual(['1 a', '1 b', '2 wait:b', '1 c'])
  expect(shape(['b'], { reading: new Map([['b', 'failed']]) })).toContain('2 failed:b')
  expect(shape(['c'])).toEqual(['1 a', '1 b', '1 c', '2 empty:c'])
  expect(shape(['c'], { adding: 'c' })).toEqual(['1 a', '1 b', '1 c', '2 new'])
  // Closed, it hides its new one, too, and can be opened again although nothing else is in it.
  expect(shape([], { adding: 'c' })).toEqual(['1 a', '1 b', '1 c'])
  expect(rowsOf(nodes, { open: new Set(), adding: 'c' }).at(-1)).toMatchObject({ opens: true, open: false })
  expect(shape([], { adding: null })[0]).toBe('1 new')
})

test('the way to one, and who comes after it', () => {
  expect(wayTo(nodes, 'a11')!.map(({ id }) => id)).toEqual(['a', 'a1', 'a11'])
  expect(wayTo(nodes, 'x')).toBeUndefined()
  const heir = (id: string, gone: string[]) => heirOf(wayTo(nodes, id)!, nodes, (each) => !gone.includes(each))
  expect(heir('a1', ['a1'])).toBe('a2')
  expect(heir('a2', ['a2'])).toBe('a1')
  expect(heir('a11', ['a11'])).toBe('a1')
  expect(heir('a1', ['a', 'a1', 'a2'])).toBe('b')
  expect(heir('a', ['a', 'b', 'c'])).toBeUndefined()
})
