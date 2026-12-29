// The tables of a running world and the changes made to them. Every change is noted while a call
// runs, so the call's answer can name what an undo needs: a token, behind which the store keeps the
// rows as they were. Taking a change back is itself a change with a token, which is the redo.

import { Refusal, type Row } from './query'

type Tables = Record<string, Row[]>
type Fields = Record<string, unknown>

/** One row's change: `before` and `after` hold only the fields an update touched. */
type Change =
  | { kind: 'insert'; table: string; id: string; born: object }
  | { kind: 'remove'; table: string; row: Row; index: number }
  | { kind: 'update'; table: string; id: string; born: object; before: Fields; after: Fields }

interface Step {
  changes: Change[]
  /** What the call planned for later and has not happened yet. */
  planned: Set<() => void>
}

export interface TableStore {
  tables: Tables
  insert(table: string, row: Row): Row
  update(table: string, id: string, patch: object): Row | undefined
  remove(table: string, id: string): boolean
  /** Runs `work` as one step: a token when it changed a row. */
  step<Result>(work: () => Result): { result: Result; token: string | undefined }
  /** Notes a planned follow-up on the step that is running, and answers the function that marks it done. */
  plan(cancel: () => void): () => void
  /** Takes a step back, once; false for a token the store does not know (any more). */
  revert(token: string): boolean
  /** Puts other rows into the tables and forgets every step. */
  replace(tables: Tables): void
}

/** Steps kept for an undo; the oldest go first. */
const kept = 200

export function createStore(seeded: Tables, changed: () => void): TableStore {
  const tables = seeded
  const steps = new Map<string, Step>()
  let current: Step | undefined
  let lastToken = 0
  /** Which insertion a row came from, whatever was changed in it since: another one may have taken its id. */
  const births = new WeakMap<Row, object>()
  function birthOf(row: Row): object {
    const born = births.get(row) ?? {}
    births.set(row, born)
    return born
  }

  const rowsOf = (table: string): Row[] => {
    const rows = tables[table]
    if (rows === undefined) throw new TypeError(`fake engine: there is no table "${table}"`)
    return rows
  }

  function note(change: Change): void {
    current?.changes.push(change)
    changed()
  }

  function put(table: string, row: Row, index: number): void {
    rowsOf(table).splice(index, 0, row)
    // One that comes back is still the one it was.
    note({ kind: 'insert', table, id: row.id, born: birthOf(row) })
  }

  function remove(table: string, id: string): boolean {
    const rows = rowsOf(table)
    const index = rows.findIndex((row) => row.id === id)
    const row = rows[index]
    if (row === undefined) return false
    rows.splice(index, 1)
    note({ kind: 'remove', table, row, index })
    return true
  }

  /** Replaces the row with a patched copy: the payload a subscription pushed last keeps the old one to diff against. */
  function update(table: string, id: string, patch: object): Row | undefined {
    const rows = rowsOf(table)
    const index = rows.findIndex((row) => row.id === id)
    const row = rows[index]
    if (row === undefined) return undefined
    const before: Fields = {}
    const after: Fields = {}
    const next = { ...row } as Row & Fields
    for (const [name, value] of Object.entries(patch)) {
      if (Object.hasOwn(row, name)) before[name] = (row as Row & Fields)[name]
      after[name] = value
      if (value === undefined) delete next[name]
      else (next as Fields)[name] = value
    }
    rows[index] = next
    const born = birthOf(row)
    births.set(next, born)
    note({ kind: 'update', table, id, born, before, after })
    return next
  }

  /** The other way round, newest first. A field somebody has changed since keeps their value. */
  function invert(change: Change): void {
    if (change.kind === 'insert') {
      const row = rowsOf(change.table).find((candidate) => candidate.id === change.id)
      if (row !== undefined && birthOf(row) === change.born) remove(change.table, change.id)
    } else if (change.kind === 'remove') {
      if (!rowsOf(change.table).some((row) => row.id === change.row.id)) put(change.table, change.row, change.index)
    } else {
      const row = rowsOf(change.table).find((candidate) => candidate.id === change.id) as (Row & Fields) | undefined
      if (row === undefined || birthOf(row) !== change.born) return
      const mine = Object.keys(change.after).filter((name) => JSON.stringify(row[name]) === JSON.stringify(change.after[name]))
      if (mine.length > 0) update(change.table, change.id, Object.fromEntries(mine.map((name) => [name, change.before[name]])))
    }
  }

  function step<Result>(work: () => Result): { result: Result; token: string | undefined } {
    const outer = current
    const mine: Step = { changes: [], planned: new Set() }
    current = mine
    try {
      const result = work()
      if (mine.changes.length === 0) return { result, token: undefined }
      const token = `undo-${++lastToken}`
      steps.set(token, mine)
      const oldest = steps.size > kept ? steps.keys().next().value : undefined
      if (oldest !== undefined) steps.delete(oldest)
      return { result, token }
    } catch (error) {
      // A refused call changes nothing, whatever it had done before it was refused.
      current = undefined
      for (const cancel of mine.planned) cancel()
      for (const change of mine.changes.reverse()) invert(change)
      throw error
    } finally {
      current = outer
    }
  }

  return {
    tables, update, remove, step,
    insert(table, row) {
      // As the key of a real table: a second row of one id would be the one that a later step takes away.
      if (rowsOf(table).some((other) => other.id === row.id)) throw new Refusal('conflict')
      put(table, row, rowsOf(table).length)
      return row
    },
    plan(cancel) {
      const mine = current
      mine?.planned.add(cancel)
      return () => mine?.planned.delete(cancel)
    },
    revert(token) {
      const back = steps.get(token)
      if (back === undefined) return false
      steps.delete(token)
      for (const cancel of back.planned) cancel()
      for (const change of [...back.changes].reverse()) invert(change)
      return true
    },
    replace(next) {
      steps.clear()
      for (const name of Object.keys(tables)) tables[name]?.splice(0, Infinity, ...(next[name] ?? []))
      changed()
    },
  }
}
