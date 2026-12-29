// The account of the coming weeks, put together from the books: what leaves by itself, what was
// ordered, what the visitor is about to order, and the invoices that fall due.
import { computed, ref } from 'vue'
import { cashDays, type CashDay, type Movement } from '../rules/cash'
import { monthOf, sum } from '../rules/money'
import { vatDueOf } from '../rules/vat'
import { atReset, books, today } from './books'
import { arrivalDay, bank, bankingDay, billRows, figuresOf, moved, openInvoices } from './derived'

/** The day wages and rent are due: the picture ends there. */
export const horizon = '2027-01-04'

/** The VAT of a month (`vat:2026-11`): as it was sent, or what the books say so far while nobody has filed it. */
const vatOf = (month: string): number => (books.periods[month]?.state === 'filed' ? books.periods[month].figures?.['83'] : figuresOf(month)['83']) ?? 0
/** What the bank takes without being told: tax, wages, rent, direct debits. */
export const direct = computed((): Movement[] => [
  ...Object.values(books.standing).map(({ id, date, amount }) => ({ date, of: id, amount })),
  ...Object.values(books.periods).filter(({ id }) => id < monthOf(today()) && vatDueOf(id) >= today() && vatOf(id) > 0).map(({ id }) => ({ date: vatDueOf(id), of: `vat:${id}`, amount: -vatOf(id) })),
  ...billRows.value.filter(({ row, state }) => state === 'approved' && row.via === 'debit' && !moved.value.has(row.id)).map(({ row, open }) => ({ date: bankingDay(row.due), of: row.id, amount: -open })),
].sort((a, b) => a.date.localeCompare(b.date)))

const ordered = computed((): Movement[] => Object.values(books.orders).flatMap((order) => {
  const paid = billRows.value.find(({ row }) => row.id === order.id)?.state === 'paid'
  return moved.value.has(order.id) || paid ? [] : [{ date: order.on, of: order.id, amount: -order.amount }]
}))

/** Day by day until the horizon, with these payments on top of what is ordered already. What the statement shows must not count twice. */
export function cashWith(payments: readonly Movement[], until = horizon): CashDay[] {
  const income = openInvoices.value.map(({ row, open }) => ({ date: arrivalDay(row.due), of: row.id, amount: open - (moved.value.get(row.id) ?? 0) }))
    .filter(({ date, amount }) => amount > 0 && date >= today())
  return cashDays(bank.value.statement, today(), until, [...direct.value, ...ordered.value, ...payments], income)
}
/** How much the overdue invoices would bring, less what has come already: they are in neither line. */
export const overdueSum = computed(() => sum(openInvoices.value.filter(({ state }) => state === 'overdue').map(({ open, arrived }) => open - arrived)))

/** Every bill goes out until somebody changes a tick. From then on it is as they said, about the bills they saw: one that comes to them later is not paid because it is there. */
const said = ref<{ among: readonly string[]; ticked: readonly string[] }>()
/** Whether invoices are counted on the day they are due: somebody's own judgement, kept from visit to visit. */
export const counted = ref(true)
atReset(() => { said.value = undefined; counted.value = true })
export const tick = (among: readonly string[], ids: readonly string[]): void => { said.value = { among, ticked: [...ids] } }
/** Which of these go out. */
export function tickedOf(all: readonly string[]): string[] {
  const { among, ticked } = said.value ?? { among: [], ticked: [] }
  // Of the bills it was said about none is left: the next ones begin anew.
  return all.some((id) => among.includes(id)) ? all.filter((id) => ticked.includes(id)) : [...all]
}
