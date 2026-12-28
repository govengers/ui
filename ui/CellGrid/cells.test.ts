// The arithmetic of a CellGrid: cells as rows, and where every key leads.
import { expect, test } from 'bun:test'
import { rowsOf, stepFrom, type Cell, type CellGroup } from './cells'

const cell = (key: string): Cell => ({ key, label: key })
const cells = (...keys: string[]) => keys.map(key => (key === '-' ? null : cell(key)))
/** a b c / d e, then a rack of two columns with a hole: f - / - g, then h. */
const groups: CellGroup[] = [{ key: 'one', cells: cells('a', 'b', 'c', 'd', 'e') }, { key: 'rack', columns: 2, cells: cells('f', '-', '-', 'g') }, { key: 'last', cells: cells('h') }]
const rows = rowsOf(groups, 3)
const step = (from: string, key: string, all = false) => stepFrom(rows, from, key, all)?.key

test('rows are what stands side by side: as many as fit, or as many as the group says', () => {
  expect(rows.map(({ group, index, cells: own }) => `${group}.${index} ${own.map(each => each?.key ?? '-').join('')}`)).toEqual(['0.0 abc', '0.1 de', '1.0 f-', '1.1 -g', '2.0 h'])
  expect(rowsOf([{ key: 'none', cells: [] }], 0)).toEqual([])
})

test('left and right go in reading order, over the end of a row and over holes', () => {
  expect(['c', 'e', 'f', 'g', 'h'].map(from => step(from, 'ArrowRight'))).toEqual(['d', 'f', 'g', 'h', undefined])
  expect(['a', 'd', 'g'].map(from => step(from, 'ArrowLeft'))).toEqual([undefined, 'c', 'f'])
})

test('up and down stay in the column, or go to the nearest cell of that row', () => {
  expect([step('b', 'ArrowDown'), step('c', 'ArrowDown'), step('d', 'ArrowDown'), step('f', 'ArrowDown'), step('g', 'ArrowDown'), step('h', 'ArrowDown')]).toEqual(['e', 'e', 'f', 'g', 'h', undefined])
  expect([step('h', 'ArrowUp'), step('f', 'ArrowUp'), step('a', 'ArrowUp')]).toEqual(['g', 'd', undefined])
})

test('in a rack up and down stay there: the next one stands beside it', () => {
  const down = (from: string, key: string) => stepFrom(rows, from, key, false, [false, true, false])?.key
  expect([down('f', 'ArrowDown'), down('g', 'ArrowDown'), down('f', 'ArrowUp'), down('d', 'ArrowDown'), down('g', 'ArrowRight')]).toEqual(['g', undefined, undefined, 'f', 'h'])
})

test('Home and End for the row, with Ctrl for all; Page keys from group to group', () => {
  expect([step('e', 'Home'), step('a', 'End'), step('e', 'Home', true), step('a', 'End', true)]).toEqual(['d', 'c', 'a', 'h'])
  expect([step('b', 'PageDown'), step('g', 'PageDown'), step('h', 'PageDown'), step('h', 'PageUp'), step('g', 'PageUp'), step('b', 'PageUp')]).toEqual(['f', 'h', undefined, 'f', 'a', undefined])
  // Of the rack nothing is asked for: the page keys go over it, both ways.
  const few = rows.map(row => ({ ...row, cells: row.group === 1 ? row.cells.map(() => null) : row.cells }))
  expect([stepFrom(few, 'a', 'PageDown')?.key, stepFrom(few, 'h', 'PageUp')?.key]).toEqual(['h', 'a'])
  expect([step('a', 'x'), step('gone', 'End')]).toEqual([undefined, undefined])
})
