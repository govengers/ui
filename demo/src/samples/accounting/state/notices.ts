// What time or others brought, read from the books like everything else: a question from the tax adviser,
// a return that is due, a customer who has not paid. What is settled stops waiting by itself; what the
// visitor did is no news to them. The words are made in parts/notices.ts.
import { computed } from 'vue'
import { addDays, addMonths, daysBetween, monthOf } from '../rules/money'
import type { Bill, Note } from '../rules/types'
import { vatDueOf } from '../rules/vat'
import { books, today } from './books'
import { daysLate, invoiceRows, notesOn } from './derived'

interface Base {
  id: string
  /** Local time, `2026-12-07T16:20`. */
  at: string
  /** The visitor has to do something about it. */
  waits: boolean
}
export type Notice = Base & (
  | { kind: 'asked' | 'answered'; note: Note }
  | { kind: 'vatDue'; month: string; due: string }
  | { kind: 'bankEnds'; due: string }
  | { kind: 'arrived'; bills: readonly Bill[] }
  | { kind: 'overdue'; number: string; customer: string; open: number; due: string }
)
/** How many days ahead something is said, and how long it is news. */
const week = 7
const near = (day: string): boolean => daysBetween(today(), day) <= week

const talk = (): Notice[] => Object.values(books.notes).filter(({ from }) => from !== 'nele').map((note) => ({
  id: note.id, kind: note.to === 'nele' ? 'asked' : 'answered', at: note.at, note,
  waits: note.to === 'nele' && notesOn(note.on.table, note.on.id).at(-1)?.id === note.id,
}))

function dates(): Notice[] {
  const month = addMonths(monthOf(today()), -1)
  const [due, until] = [vatDueOf(month), books.connections['bank']?.until]
  return [
    ...(books.periods[month]?.state === 'open' && near(due) ? [{ id: `vat-${month}`, kind: 'vatDue' as const, at: `${addDays(due, -week)}T08:00`, waits: true, month, due }] : []),
    ...(until !== undefined && near(until) ? [{ id: `bank-${until}`, kind: 'bankEnds' as const, at: `${addDays(until, -week)}T08:00`, waits: true, due: until }] : []),
  ]
}

/** By mail and scan, put together by day. What the visitor dropped here themselves is no news. */
function arrivals(): Notice[] {
  const days = new Map<string, Bill[]>()
  for (const bill of Object.values(books.bills)) {
    const { from, arrived = '' } = bill.reading ?? {}
    if (from !== undefined && from !== 'upload' && daysLate(arrived) < week) days.set(arrived, [...(days.get(arrived) ?? []), bill])
  }
  return [...days].map(([day, bills]) => ({ id: `arrived-${day}`, kind: 'arrived', at: `${day}T14:35`, waits: false, bills }))
}

/** The day after it should have been paid. */
const late = (): Notice[] => invoiceRows.value.filter(({ row, state }) => state === 'overdue' && daysLate(row.due) <= week)
  .map(({ row, open }) => ({ id: `overdue-${row.id}`, kind: 'overdue', at: `${addDays(row.due, 1)}T07:10`, waits: false, number: row.no, customer: row.customer, open, due: row.due }))

export const notices = computed((): Notice[] => [...talk(), ...dates(), ...arrivals(), ...late()])
