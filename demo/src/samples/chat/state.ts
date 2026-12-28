// The state of the running application and the one way to change it. change() writes rows and answers
// with its inverse: exactly the rows it touched are put back as they were, whatever happened to others
// meanwhile. Rows are replaced, never changed in place.
import { reactive } from 'vue'
import { seed } from './data/seed'
import type { Id, RowOf, State, TableName } from './types'

/** Takes a change back. */
export type Inverse = () => void

export const state: State = reactive(seed())

export interface Writer {
  /** Adds the row, or replaces the one with its id. */
  put<Table extends TableName>(table: Table, row: RowOf<Table>): void
  /** Changes some fields of a row that is there. */
  patch<Table extends TableName>(table: Table, id: Id, fields: Partial<RowOf<Table>>): void
  drop(table: TableName, id: Id): void
}

export function change(write: (writer: Writer) => void): Inverse {
  /** How to put back what was there before the first touch, in the order of touching. */
  const before = new Map<string, () => void>()
  const rows = (table: TableName): Record<Id, object | undefined> => state[table]
  const remember = (key: string, holder: Record<string, unknown>, name: string): void => {
    if (before.has(key)) return
    const had = name in holder
    const value = holder[name]
    before.set(key, () => void (had ? (holder[name] = value) : delete holder[name]))
  }
  const back = (): void => { for (const restore of [...before.values()].reverse()) restore() }
  try {
    write({
      put(table, row) {
        remember(`${table}/${row.id}`, rows(table), row.id)
        rows(table)[row.id] = row
      },
      patch(table, id, fields) {
        const row = rows(table)[id]
        if (row === undefined) throw new Error(`no ${id} in ${table}`)
        const now = { ...row, ...fields }
        const old = row as Record<string, unknown>
        const key = `${table}/${id}`
        // Only these fields go back: what somebody else changed in the row meanwhile stays.
        if (!before.has(key)) {
          for (const name of Object.keys(fields)) {
            if (before.has(`${key}#${name}`)) continue
            const had = name in old
            before.set(`${key}#${name}`, () => {
              const { [name]: _, ...rest } = (rows(table)[id] ?? {}) as Record<string, unknown>
              if (rows(table)[id] !== undefined) rows(table)[id] = had ? { ...rest, [name]: old[name] } : rest
            })
          }
        }
        rows(table)[id] = now
      },
      drop(table, id) {
        remember(`${table}/${id}`, rows(table), id)
        delete rows(table)[id]
      },
    })
  } catch (failure) {
    back() // All of it or nothing.
    throw failure
  }
  return back
}

/** Several inverses as one, the last change first. */
export const all = (...inverses: Inverse[]): Inverse => () => { for (const inverse of [...inverses].reverse()) inverse() }

/** Everything as it was at the start. `empty` is a new workspace: rooms and people, nothing written. */
export function reset(empty = false): void {
  Object.assign(state, seed(empty))
}
