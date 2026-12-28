// What can be done with a bill or a slip: check it, send it back, pay it.
import { accountOf, billState, notesOn, paymentOf, supplierOf } from '../state/derived'
import { books, freshId, need, Refused, stamp, today, write, type Back } from '../state/books'
import { addDays, percentOf } from '../rules/money'
import { discountFrom, postBill, rateOf } from '../rules/posting'
import type { Bill, BillField, Person } from '../rules/types'
import { placeLine } from './bank'

export type BillChange = Partial<Pick<Bill, 'no' | 'date' | 'due' | 'net' | 'vat' | 'account'>>

/** The total the net amount and the rate give. */
export const totalOf = (bill: Pick<Bill, 'net' | 'tax'>): number => bill.net + percentOf(bill.net, rateOf(bill.tax))

/** The bill this one is a copy of, as long as that one is there. */
export const originalOf = (bill: Bill): Bill | undefined => (bill.duplicateOf === undefined ? undefined : books.bills[bill.duplicateOf])

/** Posts the bill as it stands in the form. A field that differs from the document keeps what was read. */
export function approveBill(id: string, change: BillChange = {}): Back {
  const before = need('bills', id)
  if (before.stage === 'approved') throw new Refused('approvedAlready', { number: before.no })
  const original = originalOf(before)
  if (original) throw new Refused('copy', { number: original.no })
  const bill = { ...before, ...change }
  if (bill.no.trim() === '') throw new Refused('noNumber')
  if (bill.net <= 0) throw new Refused('noAmount')
  if (accountOf(bill.account) === undefined) throw new Refused('noAccount', { account: bill.account })
  if (Math.abs(bill.net + bill.vat - totalOf(bill)) > 1) throw new Refused('totalWrong', { should: totalOf(bill) })
  const read = Object.fromEntries((Object.keys(change) as BillField[]).filter((field) => change[field] !== before[field]).map((field) => [field, before[field]]))
  return write((to) => {
    const approved: Bill = { ...bill, stage: 'approved', ...(Object.keys(read).length === 0 ? {} : { read: { ...read, ...before.read } }) }
    to.put('bills', approved)
    to.put('entries', { ...postBill(approved), by: 'nele', at: stamp() })
  })
}

/** Back to Jonas with a sentence. */
export function returnBill(id: string, text: string, to: Person = 'jonas'): Back {
  if (need('bills', id).stage === 'approved') throw new Refused('approvedAlready', { number: need('bills', id).no })
  if (text.trim() === '') throw new Refused('noText')
  return write((write_) => {
    write_.patch('bills', id, { stage: 'returned' })
    write_.put('notes', { id: freshId('note'), on: { table: 'bills', id }, from: 'nele', to, at: stamp(), text: text.trim() })
  })
}

/** Out of the inbox: a copy, or a document that is not a bill. */
export function discardBill(id: string): Back {
  const bill = need('bills', id)
  if (bill.stage === 'approved') throw new Refused('approvedAlready', { number: bill.no })
  return write((to) => {
    for (const note of notesOn('bills', id)) to.drop('notes', note.id)
    to.drop('bills', id)
  })
}

/** What the demo makes of any file that is dropped on it: the energy supplier's bill of this month. */
export function receiveBill(id = freshId('b')): Back {
  const account = supplierOf('energie')!.account
  const bill: Bill = {
    id, supplier: 'energie', no: '7731-12', date: today(), due: addDays(today(), 14), net: 20300, vat: percentOf(20300, 19), account, tax: 'V19', text: 'Electricity, December instalment',
    stage: 'check', via: 'debit', reading: { from: 'upload', arrived: today(), lines: [{ text: 'Electricity, December instalment', qty: 1, price: 20300 }] },
  }
  return write((to) => to.put('bills', bill))
}

/** The bank line a slip in the inbox belongs to. */
export const lineOfReceipt = (id: string) => Object.values(books.lines).find((line) => !line.placed && line.match?.kind === 'receipt' && line.match.id === id)
/** The slip and its bank line are one job: this does what Confirm does on the Bank page. */
export function placeReceipt(id: string): Back {
  const line = lineOfReceipt(id)
  if (line === undefined) throw new Refused('noLine')
  return placeLine(line.id)
}

export function setPayDate(id: string, date: string): Back {
  if (date < today()) throw new Refused('past')
  if (billState(need('bills', id)) !== 'approved') throw new Refused('orderedAlready', { number: need('bills', id).no })
  return write((to) => to.patch('bills', id, { payOn: date }))
}

/** Tells the bank to pay. Nothing is posted: that happens when the payment stands on the statement. */
export function orderPayments(ids: readonly string[]): Back {
  if (ids.length === 0) throw new Refused('nothingChosen')
  return write((to) => {
    for (const id of ids) {
      const bill = need('bills', id)
      if (billState(bill) !== 'approved') throw new Refused('orderedAlready', { number: bill.no })
      const { on, amount, saved } = paymentOf(bill)
      to.put('orders', { id, on, amount, saved, waived: saved === 0 ? [] : discountFrom(bill, saved), at: stamp() })
    }
  })
}

/** As long as the bank has not shown the payment. */
export function cancelOrder(id: string): Back {
  const { no } = need('bills', id)
  need('orders', id)
  if (Object.values(books.lines).some((line) => line.match?.kind === 'items' && line.match.items.some((item) => item.id === id))) throw new Refused('leftAlready', { number: no })
  return write((to) => to.drop('orders', id))
}
