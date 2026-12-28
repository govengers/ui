// The account of the coming weeks, put together from the books: what leaves by itself, what was
// ordered, what the visitor is about to order, and the invoices that fall due.
import { computed } from 'vue'
import { cashDays, type CashDay, type Movement } from '../rules/cash'
import { monthOf, sum } from '../rules/money'
import { vatDueOf } from '../rules/vat'
import { expected } from '../seed'
import { books, today } from './books'
import { bank, bankingDay, billRows, figuresOf, openInvoices } from './derived'

/** The day wages and rent are due: the picture ends there. */
export const horizon = '2027-01-04'

/** What the statement already shows, by the id of the invoice or bill: it must not count twice. */
const onStatement = computed(() => {
  const all = new Map<string, number>()
  for (const { placed, match } of Object.values(books.lines)) {
    if (!placed && match?.kind === 'items') for (const { id, amount } of match.items) all.set(id, (all.get(id) ?? 0) + Math.abs(amount))
  }
  return all
})

/** The VAT of a month (`vat:2026-11`): as it was sent, or what the books say so far while nobody has filed it. */
const vatOf = (month: string): number => (books.periods[month]?.state === 'filed' ? books.periods[month].figures?.['83'] : figuresOf(month)['83']) ?? 0
/** What the bank takes without being told: tax, wages, rent, direct debits. */
export const direct = computed((): Movement[] => [
  ...expected.map(({ date, what, amount }) => ({ date, of: what, amount })),
  ...Object.values(books.periods).filter(({ id }) => id < monthOf(today()) && vatDueOf(id) >= today() && vatOf(id) > 0).map(({ id }) => ({ date: vatDueOf(id), of: `vat:${id}`, amount: -vatOf(id) })),
  ...billRows.value.filter(({ row, state }) => state === 'approved' && row.via === 'debit' && !onStatement.value.has(row.id)).map(({ row, open }) => ({ date: bankingDay(row.due), of: row.id, amount: -open })),
].sort((a, b) => a.date.localeCompare(b.date)))

const ordered = computed((): Movement[] => Object.values(books.orders).flatMap((order) => {
  const paid = billRows.value.find(({ row }) => row.id === order.id)?.state === 'paid'
  return onStatement.value.has(order.id) || paid ? [] : [{ date: order.on, of: order.id, amount: -order.amount }]
}))

/** Day by day until the horizon, with these payments on top of what is ordered already. */
export function cashWith(payments: readonly Movement[], until = horizon): CashDay[] {
  const income = openInvoices.value.map(({ row, open }) => ({ date: row.due, of: row.id, amount: open - (onStatement.value.get(row.id) ?? 0) }))
    .filter(({ date, amount }) => amount > 0 && date >= today())
  return cashDays(bank.value.statement, today(), until, [...direct.value, ...ordered.value, ...payments], income)
}
/** How much the overdue invoices would bring: they are in neither line. */
export const overdueSum = computed(() => sum(openInvoices.value.filter(({ state }) => state === 'overdue').map(({ open }) => open)))
