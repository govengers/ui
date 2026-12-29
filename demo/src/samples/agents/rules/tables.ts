// The rows of the state: how they are found, changed without touching the state before, and how a change is
// taken back. Every command ends here, so there is one undo for all of them: wayBack() compares two states.
import type { Id, State } from '../model'

export type Table = keyof State
type RowOf<Name extends Table> = State[Name][number]

export function find<Name extends Table>(state: State, table: Name, id: Id | null | undefined): RowOf<Name> | undefined {
  return (state[table] as RowOf<Name>[]).find((row) => row.id === id)
}
/** The row, which must be there. */
export function get<Name extends Table>(state: State, table: Name, id: Id): RowOf<Name> {
  const row = find(state, table, id)
  if (row === undefined) throw new Error(`no ${table} ${id}`)
  return row
}
export function set<Name extends Table>(state: State, table: Name, id: Id, patch: Partial<RowOf<Name>>): State {
  get(state, table, id)
  return { ...state, [table]: (state[table] as RowOf<Name>[]).map((row) => (row.id === id ? { ...row, ...patch } : row)) }
}
export function add<Name extends Table>(state: State, table: Name, ...rows: RowOf<Name>[]): State {
  return { ...state, [table]: [...state[table], ...rows] }
}
export function drop<Name extends Table>(state: State, table: Name, gone: (row: RowOf<Name>) => boolean): State {
  return { ...state, [table]: (state[table] as RowOf<Name>[]).filter((row) => !gone(row)) }
}

/** The next free number behind a prefix: R-2423 is followed by R-2424. One that was deleted is not given again. */
export function nextId(state: State, table: Table, prefix: string): Id {
  const numbers = ([...state[table], ...state.gone] as { id: Id }[]).flatMap(({ id }) => (id.startsWith(prefix) ? [Number(id.slice(prefix.length))] : [])).filter(Number.isInteger)
  return `${prefix}${Math.max(0, ...numbers) + 1}`
}

/** Takes one change back in a later state. undefined: something it changed has gone on since, so it is too late. */
export type WayBack = (state: State) => State | undefined

type AnyRow = { id: Id } & Record<string, unknown>
interface Turned { id: Id; before: Record<string, unknown>; after: Record<string, unknown> }
interface Difference { table: Table; added: AnyRow[]; removed: { row: AnyRow; at: number }[]; changed: Turned[] }

export function wayBack(before: State, after: State): WayBack {
  const differences = (Object.keys(before) as Table[]).filter((table) => before[table] !== after[table]).map((table) => compare(table, before, after))
  return (state) => {
    let next: State | undefined = state
    for (const difference of differences) next &&= takeBack(next, difference)
    return next
  }
}

function compare(table: Table, before: State, after: State): Difference {
  const old = before[table] as unknown as AnyRow[]
  const now = after[table] as unknown as AnyRow[]
  const oldById = new Map(old.map((row) => [row.id, row]))
  const nowIds = new Set(now.map((row) => row.id))
  return {
    table,
    added: now.filter((row) => !oldById.has(row.id)),
    removed: old.flatMap((row, at) => (nowIds.has(row.id) ? [] : [{ row, at }])),
    changed: now.flatMap((row) => {
      const was = oldById.get(row.id)
      if (was === undefined || was === row) return []
      const keys = Object.keys(row).filter((key) => row[key] !== was[key])
      const pick = (from: AnyRow): Record<string, unknown> => Object.fromEntries(keys.map((key) => [key, from[key]]))
      return keys.length === 0 ? [] : [{ id: row.id, before: pick(was), after: pick(row) }]
    }),
  }
}

/** Field by field: a row that was changed and changed back is a new object with the old values. */
const same = (left: AnyRow, right: AnyRow): boolean => Object.keys({ ...left, ...right }).every((key) => left[key] === right[key])

function takeBack(state: State, { table, added, removed, changed }: Difference): State | undefined {
  const rows = [...(state[table] as unknown as AnyRow[])]
  for (const row of added) {
    const at = rows.findIndex((other) => other.id === row.id)
    if (at < 0 || !same(rows[at]!, row)) return undefined
    rows.splice(at, 1)
  }
  for (const { id, before, after } of changed) {
    const at = rows.findIndex((row) => row.id === id)
    const row = rows[at]
    if (row === undefined || Object.keys(after).some((key) => row[key] !== after[key])) return undefined
    rows[at] = { ...row, ...before }
  }
  for (const { row, at } of removed) rows.splice(at, 0, row)
  return { ...state, [table]: rows }
}
