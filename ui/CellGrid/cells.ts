// The cells of a CellGrid as rows, and where the arrow keys go in them. No DOM: a row here is a row on
// the screen, because the component counts how many cells fit side by side.
import type { IconName } from '../Icon/icons'

export interface Cell {
  /** Its own in the whole grid, not only in its group. */
  key: string
  /** Its full name: "A-03-2, lifting column, 12 of 20". */
  label: string
  /** Inside the cell: a number, a short code. */
  text?: string | undefined
  /** Under `text`, quieter, where cells are `lg`: the number of what lies there. */
  note?: string | undefined
  /** The key of one of the grid's states. Left out: not known yet. */
  state?: string | undefined
  /** How full it is, 0 to 1; more than 1 is too much. */
  level?: number | undefined
}

export interface CellGroup {
  key: string
  label?: string | undefined
  /** What several groups belong to: the building of a rack. Those that follow each other with the same one stand under it. */
  part?: string | undefined
  /** In reading order; `null` is a place where there is no cell. */
  cells: readonly (Cell | null)[]
  /** So many side by side, like the bays of a rack. Left out: as many as fit. */
  columns?: number | undefined
  /** Names of the columns and of the rows. */
  across?: readonly string[] | undefined
  down?: readonly string[] | undefined
}

export interface CellState {
  key: string
  label: string
  /** What tells it apart without its colour. The normal case has none. */
  icon?: IconName | undefined
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | undefined
}

/** One row of the screen: which group it belongs to, which of its rows it is, and its cells. */
export interface Row { group: number; index: number; cells: readonly (Cell | null)[] }

export function rowsOf(groups: readonly CellGroup[], fitting: number): Row[] {
  return groups.flatMap(({ cells, columns }, group) => {
    const wide = Math.max(1, columns ?? fitting)
    return Array.from({ length: Math.ceil(cells.length / wide) }, (_, index) => ({ group, index, cells: cells.slice(index * wide, (index + 1) * wide) }))
  })
}

/** How full, without the dust of a division; undefined for what is no number or less than nothing. One screw in a bin for a million is not an empty bin. */
export function levelOf({ level }: Pick<Cell, 'level'>): number | undefined {
  const dust = 1e-9
  if (!Number.isFinite(level) || level! < -dust) return undefined
  return Math.abs(level!) < dust ? 0 : Math.abs(level! - 1) < dust ? 1 : level
}

/** A share in words: a little is never "0%", and nearly all never "100%". */
export function shareText(share: number, format: (fraction: number) => string): string {
  const text = format(share)
  if (share > 0 && text === format(0)) return `<${format(0.01)}`
  return share < 1 && text === format(1) ? `>${format(0.99)}` : text
}

/**
 * The cell a key leads to, or undefined when there is none that way or the key is not one of ours. Up and
 * down stay in a rack (a group with `columns`): the next one stands beside it as well as below it.
 */
export function stepFrom(rows: readonly Row[], from: string, key: string, all = false, racks: readonly boolean[] = []): Cell | undefined {
  const row = rows.findIndex(({ cells }) => cells.some(cell => cell?.key === from))
  if (row < 0) return undefined
  const column = rows[row]!.cells.findIndex(cell => cell?.key === from)
  const cellsOf = (list: readonly Row[]): Cell[] => list.flatMap(({ cells }) => cells.filter(cell => cell !== null))
  /** Straight up or down; where nothing stands there, the nearest in that row. */
  const nearest = (list: readonly Row[]): Cell | undefined => {
    const next = list.find(({ cells }) => cells.some(cell => cell !== null))
    return next && [...next.cells.entries()].filter((entry): entry is [number, Cell] => entry[1] !== null).sort((a, b) => Math.abs(a[0] - column) - Math.abs(b[0] - column))[0]![1]
  }
  const inOrder = cellsOf(rows)
  const at = inOrder.findIndex(cell => cell.key === from)
  const own = rows[row]!.group
  const near = (list: readonly Row[]): readonly Row[] => (racks[own] ? list.filter(({ group }) => group === own) : list)
  switch (key) {
    case 'ArrowRight': return inOrder[at + 1]
    case 'ArrowLeft': return inOrder[at - 1]
    case 'ArrowDown': return nearest(near(rows.slice(row + 1)))
    case 'ArrowUp': return nearest([...near(rows.slice(0, row))].reverse())
    case 'Home': return all ? inOrder[0] : cellsOf([rows[row]!])[0]
    case 'End': return all ? inOrder.at(-1) : cellsOf([rows[row]!]).at(-1)
    case 'PageDown': return cellsOf(rows.filter(({ group }) => group > own))[0]
    // A group without a cell to go to is none: while some are asked for, that is most of them.
    case 'PageUp': {
      const before = rows.filter(({ group, cells }) => group < own && cells.some(cell => cell !== null))
      return cellsOf(before.filter(({ group }) => group === before.at(-1)!.group))[0]
    }
    default: return undefined
  }
}
