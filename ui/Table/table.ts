// The words a Table is described with, and what follows from its columns alone.
import type { InjectionKey, Ref } from 'vue'

export type TableKey = string | number

export interface TableColumn {
  key: string
  label: string
  /** The head sorts by it. 'desc': the first press puts the largest or the latest on top. */
  sortable?: boolean | 'desc' | undefined
  /** What it holds, for the words of its order: "Newest first", "Largest first", "A to Z". Figures at the end are numbers without it. */
  kind?: 'text' | 'number' | 'date' | undefined
  /** 'end' for figures: one line, in --ui-font-figures, the head on the same edge. */
  align?: 'start' | 'end' | undefined
  /** Dates and numbers that stand at the start (an order's number): in --ui-font-figures too. */
  figures?: boolean | undefined
  /** A CSS length. Without one the content decides, and a long text gives way first. */
  width?: string | undefined
  /** A long text goes on in the next line instead of being cut. */
  wrap?: boolean | undefined
  /** Its cells hold a field, whose text then stands on the edge of the column. */
  edit?: boolean | undefined
  /**
   * Its place in the two lines of a narrow row. Without it: the first column is the title, the last one
   * with `align: 'end'` the figure across from it, all others stand in the second line.
   */
  phone?: 'title' | 'figure' | 'detail' | undefined
  hideOnPhone?: boolean | undefined
  /** What the figure across from the title counts, "pcs": a narrow row has no column names. */
  unit?: string | undefined
  /** How wide the table itself has to be for this column to be there, in rem: what matters least steps aside before the names are cut. With `phone` it has its place in the two lines all the same. */
  from?: number | undefined
}

export interface TableSort { key: string; direction: 'asc' | 'desc' }

/** A group of rows as the page or the server names it; `count` when it holds more rows than are here. */
export interface TableGroup { key: TableKey; label: string; count?: number | undefined }

/** The columns a Table does not draw because it is too narrow for them now, for what stands in its toolbar: ColumnsPicker. */
export const absentColumns: InjectionKey<Readonly<Ref<readonly string[]>>> = Symbol('absentColumns')

/** Up to so many rem a row takes two lines; the container queries of the styles say the same. */
export const phoneWidth = 34

/** By `from`. The two lines of a phone give a column its own place, however wide it wants the table to be. */
export const hasRoom = ({ from, phone }: TableColumn, width: number): boolean => from === undefined || width >= from || (width <= phoneWidth && phone !== undefined)

/** What of `columns` has no room in a table so many rem wide. What the rows are in the order of always has. */
export function absentIn(columns: readonly TableColumn[], width: number, sortedBy?: string): string[] {
  return columns.filter((column) => column.key !== sortedBy && (!hasRoom(column, width) || (column.hideOnPhone && width <= phoneWidth))).map(({ key }) => key)
}

export type PhoneRole = 'title' | 'figure' | 'detail' | 'none'

/** Where each column stands in a narrow row. One title, for it names the row and leads to it at every width too; one figure at most. What the rows are in the order of is never hidden. */
export function phoneRoles(columns: readonly TableColumn[], sortedBy?: string): Record<string, PhoneRole> {
  const shown = columns.filter((column) => !column.hideOnPhone)
  const free = shown.filter((column) => column.phone === undefined)
  const title = shown.find((column) => column.phone === 'title') ?? free[0] ?? shown[0]
  const figure = shown.find((column) => column.phone === 'figure') ?? free.filter((column) => column.align === 'end' && column !== title).at(-1)
  return Object.fromEntries(columns.map((column) => [column.key, column.hideOnPhone ? (column.key === sortedBy ? 'detail' : 'none') : column === title ? 'title' : column === figure ? 'figure' : 'detail']))
}

/** A day at the end of a row is no figure: the line in front of the money (`--ui-table-figure-rule`) is not for it. For an attribute. */
export const isDay = (column: TableColumn): true | undefined => column.kind === 'date' || undefined

/** The order after a press on a head: the other way round, or the way the column starts with. */
export function nextSort(column: TableColumn, sort: TableSort | null | undefined): TableSort {
  if (sort?.key === column.key) return { key: column.key, direction: sort.direction === 'asc' ? 'desc' : 'asc' }
  return { key: column.key, direction: column.sortable === 'desc' ? 'desc' : 'asc' }
}

/** What the order by it is called, ascending and descending: "Oldest first", "Newest first". */
export function orderWords({ kind, align }: TableColumn, t: (key: string) => string): [ascending: string, descending: string] {
  const [up, down] = { text: ['ui.firstToLast', 'ui.lastToFirst'], number: ['ui.smallestFirst', 'ui.largestFirst'], date: ['ui.oldestFirst', 'ui.newestFirst'], other: ['ui.sortAscending', 'ui.sortDescending'] }[kind ?? (align === 'end' ? 'number' : 'other')]
  return [t(up!), t(down!)]
}

export const valueOf = (row: object, key: string): unknown => (row as Record<string, unknown>)[key]
export const textOf = (value: unknown): string => (value == null ? '' : String(value))
