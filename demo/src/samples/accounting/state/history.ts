// What happened to an invoice, oldest first, read from its row and from the entries that settled it.
import type { Invoice, Person } from '../rules/types'
import { books } from './books'
import { entries } from './derived'

/** `at`: the moment, where the books know it. */
export type Happened = { on: string; at?: string | undefined; by?: Person | undefined } & (
  | { what: 'issued' | 'sent' | 'issuedSent' }
  | { what: 'reminded'; level: number }
  /** Money or a discount that made the open amount smaller; `from` is the bank line, if there is one. */
  | { what: 'paid' | 'discount'; amount: number; from?: string | undefined }
  | { what: 'cancelled'; with: string }
)

export function historyOf(invoice: Invoice): Happened[] {
  if (invoice.no === '') return []
  const settled = entries.value.flatMap((entry): Happened[] => {
    const paid = -entry.postings.filter(({ no, item }) => no === '1400' && item === invoice.id).reduce((all, { amount }) => all + amount, 0)
    if (paid <= 0 || entry.source === 'invoice') return []
    // One bank line may settle several invoices: whose the discount is, only a line for one says.
    const alone = entry.postings.filter(({ no }) => no === '1400').length === 1
    const waived = !alone ? 0 : entry.postings.filter(({ no }) => no !== '1400' && no !== '1200' && no !== '1000').reduce((all, { amount }) => all + amount, 0)
    const from = entry.source === 'line' ? entry.of : undefined
    return [{ on: entry.date, what: 'paid', amount: paid - waived, from, by: entry.by, at: entry.at }, ...(waived > 0 ? [{ on: entry.date, what: 'discount' as const, amount: waived }] : [])]
  })
  const cancellation = Object.values(books.invoices).find(({ cancels }) => cancels === invoice.id)
  return [
    { on: invoice.date, what: invoice.sent === invoice.date ? 'issuedSent' as const : 'issued' as const, by: books.entries[`e-${invoice.id}`]?.by, at: books.entries[`e-${invoice.id}`]?.at },
    ...(invoice.sent && invoice.sent !== invoice.date ? [{ on: invoice.sent, what: 'sent' as const }] : []),
    ...(invoice.reminders ?? []).map((on, index) => ({ on, what: 'reminded' as const, level: index + 1 })),
    ...settled,
    ...(cancellation ? [{ on: cancellation.date, what: 'cancelled' as const, with: cancellation.no, by: books.entries[`e-${cancellation.id}`]?.by, at: books.entries[`e-${cancellation.id}`]?.at }] : []),
  ].sort((a, b) => a.on.localeCompare(b.on))
}
/** The day the last of it came in. */
export const paidOn = (invoice: Invoice): string | undefined => historyOf(invoice).filter(({ what }) => what === 'paid').at(-1)?.on
