// What happened to an invoice or a bill, oldest first, read from its row and from the entries that settled it.
import { sum } from '../rules/money'
import type { Bill, Invoice, Person, Reading } from '../rules/types'
import { books } from './books'
import { customerOf, entries } from './derived'

/** `at`: the moment, where the books know it. */
export type Happened = { on: string; at?: string | undefined; by?: Person | undefined } & (
  /** `mail`: where it went, if not where the customer gets their mail. */
  | { what: 'issued' | 'sent' | 'issuedSent'; mail?: string | undefined }
  | { what: 'reminded'; level: number }
  /** Money, a discount or a fee of the bank that made the open amount smaller; `from` is the bank line, if there is one. */
  | { what: 'paid' | 'discount' | 'fee'; amount: number; from?: string | undefined }
  | { what: 'cancelled'; with: string }
)

/** What settled an invoice (1400) or a bill (1600), by entry: the money, and what a discount or the bank took off it. */
function settlementsOf(no: '1400' | '1600', id: string): Happened[] {
  const side = no === '1400' ? -1 : 1
  return entries.value.flatMap((entry): Happened[] => {
    const settled = side * sum(entry.postings.filter((posting) => posting.no === no && posting.item === id).map(({ amount }) => amount))
    if (settled <= 0 || entry.source === 'invoice' || entry.source === 'bill') return []
    const match = entry.source === 'line' ? books.lines[entry.of]?.match : undefined
    const rest = match?.kind === 'items' ? match.rest : undefined
    // One bank line may settle several of them: then it says whose the rest is.
    const mine = rest ? rest.of === id : entry.postings.filter((posting) => posting.no === no).length === 1
    const waived = !mine ? 0 : -side * sum(entry.postings.filter((posting) => ![no, '1200', '1000', '1730'].includes(posting.no)).map(({ amount }) => amount))
    const from = entry.source === 'line' ? entry.of : undefined
    return [{ on: entry.date, what: 'paid', amount: settled - waived, from, by: entry.by, at: entry.at }, ...(waived > 0 ? [{ on: entry.date, what: rest?.why ?? 'discount' as const, amount: waived }] : [])]
  })
}

export function historyOf(invoice: Invoice): Happened[] {
  if (invoice.no === '') return []
  const cancellation = Object.values(books.invoices).find(({ cancels }) => cancels === invoice.id)
  const mail = invoice.to?.mail === customerOf(invoice.customer)?.mail ? undefined : invoice.to?.mail
  return [
    { on: invoice.date, what: invoice.sent === invoice.date ? 'issuedSent' as const : 'issued' as const, mail: invoice.sent === invoice.date ? mail : undefined, by: books.entries[`e-${invoice.id}`]?.by, at: books.entries[`e-${invoice.id}`]?.at },
    ...(invoice.sent && invoice.sent !== invoice.date ? [{ on: invoice.sent, what: 'sent' as const, mail }] : []),
    ...(invoice.reminders ?? []).map((on, index) => ({ on, what: 'reminded' as const, level: index + 1 })),
    ...settlementsOf('1400', invoice.id),
    ...(cancellation ? [{ on: cancellation.date, what: 'cancelled' as const, with: cancellation.no, by: books.entries[`e-${cancellation.id}`]?.by, at: books.entries[`e-${cancellation.id}`]?.at }] : []),
  ].sort((a, b) => a.on.localeCompare(b.on))
}
/** The day the last of it came in. */
export const paidOn = (invoice: Invoice): string | undefined => historyOf(invoice).filter(({ what }) => what === 'paid').at(-1)?.on

/** The same for a bill. */
export type BillHappened = { on: string; by?: Person | undefined } & (
  | { what: 'came'; from: Reading['from'] }
  /** `posted`: it was in the books already when this application took them over. */
  | { what: 'approved' | 'posted' }
  | { what: 'ordered'; amount: number; to: string }
  | Extract<Happened, { what: 'paid' | 'discount' | 'fee' }>
)
export function billHistory(bill: Bill): BillHappened[] {
  const entry = books.entries[`e-${bill.id}`]
  const order = books.orders[bill.id]
  const settled = settlementsOf('1600', bill.id) as Extract<Happened, { what: 'paid' | 'discount' | 'fee' }>[]
  return [
    ...(bill.reading ? [{ on: bill.reading.arrived, what: 'came' as const, from: bill.reading.from }] : []),
    ...(entry ? [{ on: entry.at?.slice(0, 10) ?? entry.date, what: entry.at ? 'approved' as const : 'posted' as const, by: entry.by }] : []),
    ...(order ? [{ on: order.at.slice(0, 10), what: 'ordered' as const, amount: order.amount, to: order.on }] : []),
    ...settled,
  ]
}
