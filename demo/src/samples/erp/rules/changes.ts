// A command's result as data: which rows it adds, changes and removes. The same list does two jobs:
// applied() shows what would happen without touching anything (ticking a fix, dragging a block), and
// the world writes it into its tables, where the engine remembers how to take it back.
import type { Entry, State, Tables } from '../data/model'

type Table = keyof State | 'history'
type RowOf<Name extends Table> = Tables[Name][number]
export type Change = {
  [Name in Table]:
    | { table: Name; insert: RowOf<Name> }
    | { table: Name; id: string; set: Partial<RowOf<Name>> }
    | { table: Name; remove: string }
}[Table]

/** The state after the changes; the one that was given stays as it is. */
export function applied(state: State, changes: readonly Change[]): State {
  const next: Record<string, { id: string }[]> = { bins: [...state.bins], production: [...state.production], sales: [...state.sales], purchases: [...state.purchases], transfers: [...state.transfers], inspections: [...state.inspections] }
  for (const change of changes) {
    const rows = next[change.table]
    if (rows === undefined) continue // the history does not bear on the plan
    if ('insert' in change) rows.push(change.insert)
    else if ('remove' in change) next[change.table] = rows.filter((row) => row.id !== change.remove)
    else next[change.table] = rows.map((row) => (row.id === change.id ? { ...row, ...change.set } : row))
  }
  return next as unknown as State
}

/** Carries changes and grows them: each step sees the state the ones before it made. */
export class Draft {
  readonly changes: Change[] = []
  state: State
  constructor(state: State) {
    this.state = state
  }
  add(...changes: Change[]): this {
    this.changes.push(...changes)
    this.state = applied(this.state, changes)
    return this
  }
  note(kind: string, records: string[], data: Entry['data'] = {}): this {
    this.changes.push({ table: 'history', insert: { id: '', at: '', by: '', kind, records, data } }) // who, when and the id are filled in when it is written
    return this
  }
}

/** The number after the highest one: PO-3326, then PO-3327. */
export function nextId(prefix: string, rows: readonly { id: string }[], digits = 4): string {
  const last = Math.max(0, ...rows.filter((row) => row.id.startsWith(`${prefix}-`)).map((row) => Number(row.id.slice(prefix.length + 1)) || 0))
  return `${prefix}-${String(last + 1).padStart(digits, '0')}`
}
