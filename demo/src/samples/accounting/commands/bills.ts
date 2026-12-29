// What can be done with a bill or a slip: check it, send it back, pay it.
import { billState, isBankingDay, notesOn, paymentOf, supplierOf, unpaid } from '../state/derived'
import { books, freshId, inPageLanguage, isFiled, mustBeCents, need, Refused, stamp, today, together, write, type Back } from '../state/books'
import { addDays, daysBetween, monthOf, percentOf } from '../rules/money'
import { discountFrom, postBill, rateOf } from '../rules/posting'
import type { Bill, BillField, Receipt } from '../rules/types'
import { sameNumber } from '../state/documents'
import { mustBeFree, reconcileLine } from './bank'

export type BillChange = Partial<Pick<Bill, 'supplier' | 'no' | 'date' | 'due' | 'net' | 'vat' | 'account'>>

/** With the day it is due where the paper names none: so many days after its date were taken, and they move with a date that is put right, until somebody says the day. */
export const filledIn = (bill: Bill, change: BillChange): BillChange => (bill.reading?.noDue && change.date && change.due === undefined ? { ...change, due: addDays(change.date, daysBetween(bill.date, bill.due)) } : change)

/** The total the net amount and the rate give. */
export const totalOf = (bill: Pick<Bill, 'net' | 'tax'>): number => bill.net + percentOf(bill.net, rateOf(bill.tax))

/** The bill this one is a copy of, as long as that one is there. */
export const originalOf = (bill: Bill): Bill | undefined => (bill.duplicateOf === undefined ? undefined : books.bills[bill.duplicateOf])

/** The day its entry carries: that of the bill, or today when the return for its month is out. */
export const postingDay = (bill: Pick<Bill, 'date'>): string => (isFiled(monthOf(bill.date)) ? today() : bill.date)

/** Net and tax fit the rate, but for the cent by which a till rounds. */
function mustAddUp(row: Pick<Bill, 'net' | 'vat' | 'tax'>): void {
  mustBeCents(row.net, row.vat)
  if (Math.abs(row.net + row.vat - totalOf(row)) > 1) throw new Refused('totalWrong', { should: totalOf(row) })
}

/** Posts the bill as it stands in the form. A field that differs from the document keeps what was read. */
export function approveBill(id: string, typed: BillChange = {}): Back {
  const before = need('bills', id)
  const change = filledIn(before, typed)
  if (before.stage === 'approved') throw new Refused('approvedAlready', { number: before.no })
  const original = originalOf(before)
  if (original) throw new Refused('copy', { number: original.no })
  const bill = { ...before, ...change }
  if (supplierOf(bill.supplier) === undefined) throw new Refused('noSupplier')
  if (bill.no.trim() === '') throw new Refused('noNumber')
  if (bill.date === '' || bill.due === '') throw new Refused('noDate')
  // Somebody corrected it into one that is there already. One that was read twice is asked about before.
  const same = bill.no === before.no && bill.supplier === before.supplier ? undefined : sameNumber(bill)
  if (same) throw new Refused('sameNumber', { number: same.no })
  if (bill.net <= 0) throw new Refused('noAmount')
  mustBeFree(bill.account)
  mustAddUp(bill)
  const read = Object.fromEntries((Object.keys(change) as BillField[]).filter((field) => change[field] !== before[field]).map((field) => [field, before[field]]))
  return write((to) => {
    const approved: Bill = { ...bill, stage: 'approved', ...(Object.keys(read).length === 0 ? {} : { read: { ...read, ...before.read } }) }
    to.put('bills', approved)
    to.put('entries', { ...postBill(approved), date: postingDay(approved), by: 'nele', at: stamp() })
  })
}

/** A line of the statement shows the payment, reconciled or not: from then on nothing about it can be changed. */
export const onStatement = (id: string): boolean => Object.values(books.lines).some(({ pays, match }) => pays === id || (match?.kind === 'items' && match.items.some((item) => item.id === id)))

/** The approval was a mistake: the entry goes, the bill waits to be checked again. Not once money is on its way. */
export function reopenBill(id: string): Back {
  const bill = need('bills', id)
  const state = billState(bill)
  if (state === 'ordered') throw new Refused('orderedAlready', { number: bill.no })
  if (state !== 'approved') throw new Refused('paidMeanwhile', { number: bill.no })
  if (onStatement(id)) throw new Refused('leftAlready', { number: bill.no })
  return write((to) => {
    to.drop('entries', `e-${id}`)
    to.patch('bills', id, { stage: 'check', payOn: undefined })
  })
}

/** Same supplier, number and amount, and still not a copy: from now on a bill like any other, that says somebody decided so. */
export function isAnotherBill(id: string): Back {
  if (originalOf(need('bills', id)) === undefined) throw new Refused('gone')
  return write((to) => to.patch('bills', id, { duplicateOf: undefined, another: true }))
}

/** Jonas has it, and the visitor wants to look at it after all. */
export function takeBackBill(id: string): Back {
  if (need('bills', id).stage !== 'returned') throw new Refused('gone')
  return write((to) => {
    to.patch('bills', id, { stage: 'check' })
    for (const note of notesOn('bills', id).slice(-1)) to.drop('notes', note.id)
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

/** What the demo makes of any file that is dropped on it: the energy supplier's bill of this month. A second file is a second copy. */
export function receiveBill(id = freshId('b')): Back {
  const net = 20300
  const first = Object.values(books.bills).find(({ supplier, no }) => supplier === 'energie' && no === '7731-12')
  const bill: Bill = {
    id, supplier: 'energie', no: '7731-12', date: today(), due: addDays(today(), 14), net, vat: percentOf(net, 19), account: supplierOf('energie')!.account, tax: 'V19', text: 'Electricity, December',
    stage: 'check', via: 'debit', ...(first ? { duplicateOf: first.id } : {}),
    lines: [{ text: 'Abschlag Strom, Dezember 2026', qty: 1, unit: 'month', price: net }], reading: { from: 'upload', arrived: today() },
  }
  return write((to) => to.put('bills', inPageLanguage(bill)))
}

/** The bank line a slip in the inbox belongs to. */
export const lineOfReceipt = (id: string) => Object.values(books.lines).find((line) => !line.reconciled && line.match?.kind === 'receipt' && line.match.id === id)
/** The slip and its bank line are one job: this does what Confirm does on the Bank page, with the account chosen here. */
export function matchReceipt(id: string, change: Partial<Pick<Receipt, 'net' | 'vat' | 'account'>> = {}): Back {
  const line = lineOfReceipt(id)
  if (line === undefined) throw new Refused('noLine')
  const receipt = { ...need('receipts', id), ...change }
  mustBeFree(receipt.account)
  if (change.net !== undefined || change.vat !== undefined) mustAddUp(receipt)
  return together([() => write((to) => to.patch('receipts', id, change)), () => reconcileLine(line.id)])
}

export function setPayDate(id: string, date: string): Back {
  if (date < today()) throw new Refused('past')
  if (!isBankingDay(date)) throw new Refused('noBankingDay', { date })
  if (billState(need('bills', id)) !== 'approved') throw new Refused('orderedAlready', { number: need('bills', id).no })
  return write((to) => to.patch('bills', id, { payOn: date }))
}

/** The day and the amount somebody saw when they said yes. */
export type Seen = ReadonlyMap<string, { on: string; amount: number }>

/** Tells the bank to pay. Nothing is posted: that happens when the payment stands on the statement. With `seen` it refuses a payment that has become another one since. */
export function orderPayments(ids: readonly string[], seen?: Seen): Back {
  if (ids.length === 0) throw new Refused('nothingChosen')
  return write((to) => {
    for (const id of ids) {
      const bill = need('bills', id)
      if (billState(bill) !== 'approved') throw new Refused('orderedAlready', { number: bill.no })
      if (unpaid(bill) === 0) throw new Refused('leftAlready', { number: bill.no })
      const { on, amount, saved } = paymentOf(bill)
      const yes = seen?.get(id)
      if (yes && (yes.on !== on || yes.amount !== amount)) throw new Refused('paymentChanged', { number: bill.no })
      to.put('orders', { id, on, amount, saved, waived: saved === 0 ? [] : discountFrom(bill, saved), at: stamp() })
    }
  })
}

/** Several at once: all of them or none. */
export const cancelOrders = (ids: readonly string[]): Back => together(ids.map((id) => () => cancelOrder(id)))

/** As long as the bank has not shown the payment. */
export function cancelOrder(id: string): Back {
  const { no } = need('bills', id)
  need('orders', id)
  if (onStatement(id)) throw new Refused('leftAlready', { number: no })
  return write((to) => to.drop('orders', id))
}
