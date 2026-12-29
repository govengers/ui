// Where a record stands at the moment. The search, the notices, the toasts and every link from one record
// to another ask here, so none of them leads to a list the record has left.
import type { RouteLocationRaw } from 'vue-router'
import { invoiceLink, linkTo } from '../routes'
import { monthOf } from '../rules/money'
import { entriesBehind, taxMonthOf, wholeForm } from '../rules/vat'
import { books } from '../state/books'
import { isWaiting } from '../state/derived'

export const placeOf = {
  invoices: invoiceLink,
  lines(id: string): RouteLocationRaw {
    const line = books.lines[id]
    const tab = line?.reconciled ? { tab: 'reconciled' } : line && isWaiting(line) ? { tab: 'waiting' } : {}
    return linkTo('bank', {}, { ...tab, line: id })
  },
  /** On the desk until it is approved, then among all the others. */
  bills: (id: string): RouteLocationRaw => linkTo(books.bills[id]?.stage === 'approved' ? 'bills.all' : 'bills', {}, { id }),
  /** On the desk until its bank line is reconciled, then it is an entry. */
  receipts: (id: string): RouteLocationRaw => (books.receipts[id]?.status === 'inbox' ? linkTo('bills', {}, { id }) : placeOf.entries(`e-${id}`)),
  /** In the return its month goes into: that is where somebody asks about it. Without VAT on the sheet of its first account. */
  entries(id: string): RouteLocationRaw {
    const entry = books.entries[id]
    const month = entry ? taxMonthOf(entry) : ''
    if (entry && !wholeForm.some((line) => entriesBehind([entry], month, line).length > 0)) return linkTo('reports.account', { no: entry.postings[0]!.no }, { period: monthOf(entry.date), entry: id })
    return linkTo('vat', { month }, { entry: id })
  },
  accounts: (no: string): RouteLocationRaw => linkTo('reports.account', { no }),
}
