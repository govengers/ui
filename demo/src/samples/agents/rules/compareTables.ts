// Two versions of a table as one: the rows and columns of both, in the order of the new one, and of each cell
// whether it came, went or says something else. Rows and columns are the same ones where their names are.
import { cellsOf, isRow, isRule } from './documents'

export type Fate = 'same' | 'new' | 'gone' | 'changed'
export interface ComparedCell { fate: Fate; before: string; after: string }
export interface ComparedTable {
  heads: { name: string; fate: Fate; /** Figures: they stand at the end of their column. */ end: boolean }[]
  rows: { name: string; fate: Fate; /** Printed bold, as it is in the document. */ strong: boolean; cells: ComparedCell[] }[]
}
interface Read { heads: string[]; ends: boolean[]; rows: Map<string, { cells: string[]; strong: boolean }> }

/** A document that is one table and nothing else, its rows known by their first cell. */
function read(markdown: string): Read | null {
  const lines = markdown.split('\n').filter((line) => line.trim() !== '')
  const [head, rule, ...rows] = lines
  if (head === undefined || rule === undefined || !lines.every(isRow) || !isRule(rule)) return null
  const named = new Map(rows.map((line) => [cellsOf(line)[0]!, { cells: cellsOf(line), strong: line.includes('**') }]))
  // Two rows of one name could not be told apart.
  return named.size < rows.length ? null : { heads: cellsOf(head), ends: cellsOf(rule).map((cell) => cell.endsWith(':')), rows: named }
}
/** All names of both: the new ones in their order, and what is gone behind the one it stood behind. */
function both(before: readonly string[], after: readonly string[]): string[] {
  const all = [...after]
  before.forEach((name, at) => { if (!after.includes(name)) all.splice(at === 0 ? 0 : all.indexOf(before[at - 1]!) + 1, 0, name) })
  return all
}
const fateOf = (was: boolean, is: boolean): Fate => (was === is ? 'same' : is ? 'new' : 'gone')

/** Null where one of the two is not a table alone: then they are compared as texts. */
export function compareTables(older: string, newer: string): ComparedTable | null {
  const [before, after] = [read(older), read(newer)]
  if (before === null || after === null) return null
  const heads = both(before.heads, after.heads)
  const cell = (from: Read, row: string, column: string): string => from.rows.get(row)?.cells[from.heads.indexOf(column)] ?? ''
  return {
    heads: heads.map((name) => ({ name, fate: fateOf(before.heads.includes(name), after.heads.includes(name)), end: (after.ends[after.heads.indexOf(name)] ?? before.ends[before.heads.indexOf(name)])! })),
    rows: both([...before.rows.keys()], [...after.rows.keys()]).map((name) => ({
      name, fate: fateOf(before.rows.has(name), after.rows.has(name)), strong: (after.rows.get(name) ?? before.rows.get(name))!.strong,
      cells: heads.map((column) => {
        const [was, is] = [cell(before, name, column), cell(after, name, column)]
        return { before: was, after: is, fate: was === is ? 'same' : was === '' ? 'new' : is === '' ? 'gone' : 'changed' }
      }),
    })),
  }
}
