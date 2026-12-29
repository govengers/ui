// The books: one table per kind of row, and the only way to write them. A command (commands/) runs in
// `write`; what it wrote comes back as a function that takes exactly that back. A filed month refuses
// here, below every page, so no page can forget it.
import { shallowReactive } from 'vue'
import { monthOf, sum } from '../rules/money'
import type { Rows } from '../rules/opening'
import type { Bill, Connection, Customer, Entry, Invoice, Line, Note, Order, Period, Receipt, Rule, Standing } from '../rules/types'
import { taxMonthOf } from '../rules/vat'
import { filing } from './filing'

export interface Tables {
  customers: Record<string, Customer>
  lines: Record<string, Line>
  invoices: Record<string, Invoice>
  bills: Record<string, Bill>
  receipts: Record<string, Receipt>
  entries: Record<string, Entry>
  periods: Record<string, Period>
  rules: Record<string, Rule>
  notes: Record<string, Note>
  orders: Record<string, Order>
  connections: Record<string, Connection>
  standing: Record<string, Standing>
}
export type Table = keyof Tables
type Row<Name extends Table> = Tables[Name][string]

const names: readonly Table[] = ['customers', 'lines', 'invoices', 'bills', 'receipts', 'entries', 'periods', 'rules', 'notes', 'orders', 'connections', 'standing']

/** Read them anywhere, a computed follows. Rows are never changed in place: write through a command. */
export const books = Object.fromEntries(names.map((name) => [name, shallowReactive({})])) as unknown as { readonly [Name in Table]: Readonly<Tables[Name]> }
const tables = books as unknown as Record<Table, Record<string, unknown>>

/** Takes back what one command wrote. Once: a second call does nothing. */
export type Back = () => void

/** Why a command was refused: a key below `accounting.refused` and what it names. It answers like a server that says no. */
export class Refused extends Error {
  readonly status = 409
  /** `in_progress` for one that is over in a moment: the same again will do then. */
  readonly code: string | undefined
  readonly reason: string
  readonly named: Record<string, string | number>
  constructor(reason: string, named: Record<string, string | number> = {}, code?: string) {
    super(reason)
    this.code = code
    this.reason = reason
    this.named = named
    this.name = 'Refused'
  }
}

/** The row, or the refusal that it is gone. */
export function need<Name extends Table>(table: Name, id: string): Row<Name> {
  const row = tables[table][id]
  if (row === undefined) throw new Refused('gone')
  return row as Row<Name>
}

export const isFiled = (month: string): boolean => books.periods[month]?.state === 'filed'
/** A return went out with this entry in it, by its day or as a correction of that month: from then on it is only reversed. */
export const isSent = (entry: Pick<Entry, 'id' | 'date' | 'taxMonth'>): boolean => isFiled(monthOf(entry.date)) || books.periods[taxMonthOf(entry)]?.late?.includes(entry.id) === true
/** Refuses a date in a month whose return was filed. */
export function mustBeOpen(date: string): void {
  if (isFiled(monthOf(date))) throw new Refused('filed', { month: monthOf(date) })
}
/** Refuses what would change the figures of a return that is on its way: what arrives is what somebody said yes to. */
function mustNotTravel(entry: Entry): void {
  const month = taxMonthOf(entry)
  if (filing.value?.month === month && filing.value.job.status === 'running') throw new Refused('onItsWay', { month }, 'in_progress')
}

export interface Writer {
  put<Name extends Table>(table: Name, row: Row<Name>): void
  /** Changes some fields of a row; `undefined` takes a field out. */
  patch<Name extends Table>(table: Name, id: string, change: { [Key in keyof Row<Name>]?: Row<Name>[Key] | undefined }): void
  drop(table: Table, id: string): void
}

interface Step { table: Table; id: string; before: unknown; /** The language it stood there in. */ told: typeof told }

/** Refuses what is no whole number of cents: an agent may send "500,00". */
export function mustBeCents(...amounts: number[]): void {
  if (!amounts.every(Number.isSafeInteger)) throw new Refused('noAmount')
}
/** An entry is whole cents, and its two sides are the same: whatever a command was given. */
function mustBeMoney({ postings }: Entry): void {
  mustBeCents(...postings.map(({ amount }) => amount))
  const rest = sum(postings.map(({ amount }) => amount))
  if (rest !== 0) throw new Refused('unbalanced', { rest })
}

function set(table: Table, id: string, row: unknown): void {
  if (table === 'entries' && row !== undefined) mustBeMoney(row as Entry)
  if (table === 'entries') for (const entry of [tables.entries[id], row] as (Entry | undefined)[]) if (entry) { if (isSent(entry)) throw new Refused('filed', { month: taxMonthOf(entry) }); mustNotTravel(entry) }
  if (row === undefined) delete tables[table][id]
  else tables[table][id] = row
}

/** What the sample brings along is told in the language of the page (state/language.ts), also when Undo brings it back into the other one. What a visitor writes stays as it is, whatever the words. */
let told = (row: unknown, _key?: string): unknown => row
export const inPageLanguage = <Kind>(row: Kind): Kind => told(row) as Kind
export function tell(how: typeof told, before: (row: unknown, key: string) => void = () => undefined): void {
  told = how
  for (const name of names) for (const [id, row] of Object.entries(tables[name])) {
    const key = `${name}:${id}`
    before(row, key)
    const now = told(row, key)
    if (now !== row) tables[name][id] = now
  }
}

/** All of it or nothing: refused half way, everything stands as it did, and the same can be asked for again. */
function takeBack(steps: Step[]): void {
  const done: { table: Table; id: string; after: unknown }[] = []
  try {
    for (const { table, id, before, told: then } of [...steps].reverse()) {
      const after = tables[table][id]
      set(table, id, then === told || before === undefined ? before : told(before, `${table}:${id}`))
      done.push({ table, id, after })
    }
  } catch (failure) {
    for (const { table, id, after } of done.reverse()) {
      if (after === undefined) delete tables[table][id]
      else tables[table][id] = after
    }
    throw failure
  }
  steps.length = 0
}

/** Where the commands of `together` write down what they did: they are taken back as one. */
let shared: Step[] | undefined

/** All or nothing: when `run` is refused half way, what it wrote is taken back. */
export function write(run: (to: Writer) => void): Back {
  const steps: Step[] = []
  const put = (table: Table, id: string, row: unknown): void => {
    const before = tables[table][id]
    set(table, id, row)
    steps.push({ table, id, before, told })
  }
  try {
    run({
      put: (table, row) => put(table, row.id, row),
      patch: (table, id, change) => put(table, id, Object.fromEntries(Object.entries({ ...need(table, id), ...change }).filter(([, value]) => value !== undefined))),
      drop: (table, id) => put(table, id, undefined),
    })
  } catch (failure) {
    takeBack(steps)
    throw failure
  }
  shared?.push(...steps)
  return () => takeBack(steps)
}

/** Several commands as one step: refused as a whole, taken back as a whole. */
export function together(commands: readonly (() => Back)[]): Back {
  const steps: Step[] = []
  const around = shared
  shared = steps
  try {
    for (const command of commands) command()
  } catch (failure) {
    takeBack(steps)
    throw failure
  } finally {
    shared = around
  }
  around?.push(...steps)
  return () => takeBack(steps)
}

const forgets: (() => void)[] = []
/** What a view keeps beside the books, a half-typed form or ticks, ends with them: `atReset(() => { ticks.value = [] })`. */
export const atReset = (forget: () => void): void => { forgets.push(forget) }

/** Puts these rows into the books and nothing else: the start, and every start over. */
export function reset(rows: Rows): void {
  for (const forget of forgets) forget()
  for (const name of names) {
    for (const id of Object.keys(tables[name])) delete tables[name][id]
    for (const row of (rows as unknown as Record<Table, { id: string }[] | undefined>)[name] ?? []) tables[name][row.id] = told(row)
  }
}

let made = 0
/** An id no row has yet. */
export function freshId(prefix: string): string {
  do made += 1
  while (names.some((name) => `${prefix}-${made}` in tables[name]))
  return `${prefix}-${made}`
}

export const today = (): string => {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}
/** This moment in local time, to the second. */
export const stamp = (): string => `${today()}T${new Date().toTimeString().slice(0, 8)}`
