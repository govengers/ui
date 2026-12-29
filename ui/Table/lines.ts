// What stands under each other in a Table: the heads of groups, rows, the rows inside a row, and what a
// row shows when it is open. One flat list, so that a row can travel from one group into another.
import type { TableGroup, TableKey } from './table'

export interface GroupLine<Row> { kind: 'group'; id: string; group: TableGroup; rows: Row[]; count: number; open: boolean }
export interface RowLine<Row> {
  kind: 'row'
  id: string
  key: TableKey
  row: Row
  /** 0 for the rows of the list, 1 for the rows inside one of them. */
  level: number
  /** The row it is inside of. */
  within: Row | undefined
  /** The key of the row of the list it goes with, its own at level 0: what is ticked is ticked with all that is inside. */
  top: TableKey
  /** Its place among the rows of its group, for a striped ground. */
  nth: number
  /** Something is inside it. */
  opens: boolean
  open: boolean
}
export interface DetailLine<Row> { kind: 'detail'; id: string; key: TableKey; row: Row }
/** The rows inside a row are still on their way. */
export interface PendingLine { kind: 'pending'; id: string; level: number }
export type Line<Row> = GroupLine<Row> | RowLine<Row> | DetailLine<Row> | PendingLine

/** What a line is known by. The number 1 and the text "1" are two keys. */
export const idOf = (kind: Line<object>['kind'], key: TableKey): string => `${kind}${typeof key === 'number' ? '#' : ':'}${key}`

export interface LineSource<Row> {
  rows: readonly Row[]
  keyOf: (row: Row) => TableKey
  /** The key of the group a row belongs to; without it there are no groups. */
  groupOf?: ((row: Row) => TableKey) | undefined
  /** Order, names and counts; a group no row is in stands there empty. */
  groups?: readonly TableGroup[] | undefined
  folded: ReadonlySet<TableKey>
  opened: ReadonlySet<TableKey>
  /** The rows inside a row; undefined: none, an empty list: they are on their way. */
  childrenOf?: ((row: Row) => readonly Row[] | undefined) | undefined
  /** Whether a row shows something of its own when it is open. */
  hasDetail?: ((row: Row) => boolean) | undefined
}

/** The rows of each group, in the order of `groups`, then of the rows. */
export function grouped<Row>({ rows, groupOf, groups = [] }: Pick<LineSource<Row>, 'rows' | 'groupOf' | 'groups'>): { group: TableGroup; rows: Row[] }[] {
  const found = new Map<TableKey, { group: TableGroup; rows: Row[] }>(groups.map((group) => [group.key, { group, rows: [] }]))
  for (const row of rows) {
    const key = groupOf!(row) ?? ''
    const known = found.get(key)
    if (known) known.rows.push(row)
    else found.set(key, { group: { key, label: String(key) }, rows: [row] })
  }
  return [...found.values()]
}

export function linesOf<Row>(source: LineSource<Row>): Line<Row>[] {
  const { rows, keyOf, groupOf, folded, opened, childrenOf, hasDetail } = source
  const lines: Line<Row>[] = []
  let nth = 0

  function add(list: readonly Row[], level: number, within?: Row, over?: TableKey): void {
    for (const row of list) {
      const key = keyOf(row)
      const top = over ?? key
      const inside = childrenOf?.(row)
      const detail = hasDetail?.(row) ?? false
      const opens = inside !== undefined || detail
      const open = opens && opened.has(key)
      lines.push({ kind: 'row', id: idOf('row', key), key, row, level, within, top, nth: nth++, opens, open })
      if (!open) continue
      if (detail) lines.push({ kind: 'detail', id: idOf('detail', key), key, row })
      if (inside?.length === 0) lines.push({ kind: 'pending', id: idOf('pending', key), level: level + 1 })
      else if (inside) add(inside, level + 1, row, top)
    }
  }

  if (!groupOf) add(rows, 0)
  else {
    for (const { group, rows: own } of grouped(source)) {
      const open = !folded.has(group.key)
      lines.push({ kind: 'group', id: idOf('group', group.key), group, rows: own, count: group.count ?? own.length, open })
      // The stripes begin anew, so folding one group changes no other.
      nth = 0
      if (open) add(own, 0)
    }
  }
  return lines
}
