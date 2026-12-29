// The documents of the inbox, bills and slips in one list, and what about each of them needs a look:
// a price that went up, a second copy, a day that is missing. All of it is read from the books.
import { computed } from 'vue'
import type { Bill, PaperLine, Receipt } from '../rules/types'
import { slips } from '../seed'
import { books } from './books'
import { sum } from '../rules/money'
import { billGross } from '../rules/posting'
import { inbox, supplierOf, toCheck } from './derived'
import type { Say } from './reason'

/** A bill, or a slip that no bill follows. Their ids never meet. */
export type Document = { kind: 'bill'; id: string; row: Bill } | { kind: 'receipt'; id: string; row: Receipt }

export function documentOf(id: string): Document | undefined {
  const bill = books.bills[id]
  if (bill) return { kind: 'bill', id, row: bill }
  const receipt = books.receipts[id]
  return receipt && { kind: 'receipt', id, row: receipt }
}
export const grossOf = ({ row }: Document): number => billGross(row)
/** Whose paper it is; `now`: the supplier somebody has chosen for it meanwhile. */
export const senderOf = (document: Document, now?: string): string => (document.kind === 'bill' ? (supplierOf(now ?? document.row.supplier)?.name ?? document.row.supplier) : (slips[document.id]?.shop ?? document.row.text))

/** What waits for the visitor, the oldest first. */
export const waitingDocuments = computed((): Document[] => [
  ...toCheck.value.map((row): Document => ({ kind: 'bill', id: row.id, row })),
  ...inbox.value.map((row): Document => ({ kind: 'receipt', id: row.id, row })),
].sort((a, b) => a.row.date.localeCompare(b.row.date) || a.id.localeCompare(b.id, 'en', { numeric: true })))
/** What Jonas has to find out first. */
export const returnedBills = computed(() => Object.values(books.bills).filter(({ stage }) => stage === 'returned').map((row): Document => ({ kind: 'bill', id: row.id, row })))

/** Another bill of this supplier has this number: in the books, or waiting beside it. Nobody writes one twice. */
export const sameNumber = (bill: Pick<Bill, 'id' | 'supplier' | 'no'>): Bill | undefined => {
  const plain = (no: string): string => no.replace(/\s/g, '').toUpperCase()
  return plain(bill.no) === '' ? undefined : Object.values(books.bills).find((other) => other.id !== bill.id && other.supplier === bill.supplier && plain(other.no) === plain(bill.no))
}

/** The last bill of the same supplier that was approved before this one. */
export const lastBillOf = (bill: Bill): Bill | undefined => Object.values(books.bills)
  .filter((other) => other.id !== bill.id && other.supplier === bill.supplier && other.stage === 'approved' && other.date < bill.date)
  .sort((a, b) => b.date.localeCompare(a.date))[0]

/** The same thing on two bills: it begins with the same word and comes in the same unit. Colours of an ink cost the same. */
const thing = ({ text, unit }: PaperLine): string => `${text.split(/[\s,]/)[0]} ${unit}`
export interface PriceRise { unit: PaperLine['unit']; before: number; now: number; more: number; last: Bill; /** The lines that are dearer, and how many of the thing they are, if it is one thing at one price. */ lines: PaperLine[]; qty: number | undefined }
/** A price per unit that is higher than on the supplier's last bill, and what that makes on this one. */
export function priceRise(bill: Bill): PriceRise | undefined {
  const last = lastBillOf(bill)
  if (last === undefined) return undefined
  const old = new Map([...last.lines].reverse().map((line) => [thing(line), line.price]))
  const dearer = bill.lines.filter((line) => line.price > (old.get(thing(line)) ?? Infinity))
  const [first] = dearer
  if (first === undefined) return undefined
  const alike = dearer.every((line) => thing(line) === thing(first) && line.price === first.price)
  return {
    unit: first.unit, before: old.get(thing(first))!, now: first.price, more: sum(dearer.map((line) => Math.round(line.qty * (line.price - old.get(thing(line))!)))), last,
    lines: dearer, qty: alike ? sum(dearer.map(({ qty }) => qty)) : undefined,
  }
}

/** The one thing to look at twice, or nothing: then the document is as it always is. */
export function lookAt(bill: Bill): (Say & { key: 'copy' | 'price' | 'noDue' }) | undefined {
  const original = bill.duplicateOf === undefined ? undefined : books.bills[bill.duplicateOf]
  if (original) return { key: 'copy', named: { number: original.no } }
  const rise = priceRise(bill)
  if (rise) return { key: 'price', named: { unit: rise.unit, before: rise.before, now: rise.now, rise: rise.now - rise.before, qty: rise.qty ?? 0, percent: Math.round((rise.now / rise.before - 1) * 100), more: rise.more, number: rise.last.no, date: rise.last.date } }
  return bill.reading?.noDue && !bill.reading.dueFrom ? { key: 'noDue', named: { days: 14 } } : undefined
}
