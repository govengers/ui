// What can be done with an invoice, from the draft to the cancellation.
import { addDays, monthOf, sum } from '../rules/money'
import { discountOn, invoiceTotals, postInvoice } from '../rules/posting'
import type { Entry, Invoice } from '../rules/types'
import { books, freshId, isFiled, need, Refused, stamp, today, write, type Back } from '../state/books'
import { customerOf, daysLate, invoiceState, openOf } from '../state/derived'

export type DraftLine = Invoice['lines'][number]
export const emptyLine = (tax: DraftLine['tax'] = 'U19'): DraftLine => ({ text: '', qty: 1, unit: 'pcs', price: 0, tax })

/** The due date the customer's terms give. */
export const dueFor = (customer: string, date: string): string => addDays(date, customerOf(customer)?.days ?? 14)

/** A new draft, blank or with the lines of another invoice. `id` names it for the address: `freshId('draft')`. */
export function createDraft(id = freshId('draft'), from?: Invoice): Back {
  const customer = from?.customer ?? ''
  const row: Invoice = { id, no: '', customer, date: today(), due: dueFor(customer, today()), lines: from ? from.lines.map((line) => ({ ...line })) : [emptyLine()] }
  return write((to) => to.put('invoices', row))
}

/** A draft saves itself. A new customer brings terms and tax, a new date moves the due date until that was set by hand. */
export function editDraft(id: string, change: Partial<Pick<Invoice, 'customer' | 'date' | 'due' | 'lines'>>): Back {
  const before = draft(id)
  const after: Invoice = { ...before, ...change }
  if (change.due !== undefined) after.dueByHand = true
  else if ((change.date !== undefined || change.customer !== undefined) && !before.dueByHand) after.due = dueFor(after.customer, after.date)
  if (change.customer !== undefined) {
    const abroad = customerOf(change.customer)?.vatId !== undefined
    after.lines = after.lines.map((line) => ({ ...line, tax: abroad ? 'IGL' : line.tax === 'IGL' ? 'U19' : line.tax }))
  }
  return write((to) => to.put('invoices', after))
}

export function discardDraft(id: string): Back {
  draft(id)
  return write((to) => to.drop('invoices', id))
}

function draft(id: string): Invoice {
  const invoice = need('invoices', id)
  if (invoice.no !== '') throw new Refused('issued', { number: invoice.no })
  return invoice
}

/** What stops a draft from being issued: the field by its `name`, and a key below `accounting.refused`. */
export function draftProblems(invoice: Invoice): { field: string; reason: string; named?: Record<string, string | number> }[] {
  return [
    ...(invoice.customer === '' ? [{ field: 'customer', reason: 'noCustomer' }] : []),
    ...(isFiled(monthOf(invoice.date)) ? [{ field: 'date', reason: 'filedDate', named: { month: monthOf(invoice.date) } }] : []),
    ...(invoice.lines.length === 0 ? [{ field: 'lines', reason: 'noLines' }] : []),
    ...invoice.lines.flatMap((line, index) => [
      ...(line.text.trim() === '' ? [{ field: `lines.${index}.text`, reason: 'lineText', named: { line: index + 1 } }] : []),
      ...(line.qty <= 0 ? [{ field: `lines.${index}.qty`, reason: 'lineQty', named: { line: index + 1 } }] : []),
      ...(line.price <= 0 ? [{ field: `lines.${index}.price`, reason: 'linePrice', named: { line: index + 1 } }] : []),
    ]),
  ]
}

/** The number the next invoice gets: they run without a gap, cancellations included. */
export function nextNumber(): string {
  const last = Math.max(0, ...Object.values(books.invoices).map(({ no }) => Number(no.slice(-4)) || 0))
  return `RE-${today().slice(0, 4)}-${String(last + 1).padStart(4, '0')}`
}

/** Gives the draft its number and posts it. Final for the visitor: it is asked before, and taken back only by a cancellation. */
export function issueInvoice(id: string, { send = true } = {}): Back {
  const invoice = draft(id)
  const [problem] = draftProblems(invoice)
  if (problem) throw new Refused(problem.reason, problem.named)
  const no = nextNumber()
  const { dueByHand: _, ...rest } = invoice
  const issued: Invoice = { ...rest, id: no, no, ...(send ? { sent: today() } : {}) }
  return write((to) => {
    to.drop('invoices', id)
    to.put('invoices', issued)
    to.put('entries', { ...postInvoice(issued), by: 'nele', at: stamp() })
  })
}

/** A cancellation with a number of its own, that takes the whole invoice back. Final for the visitor. */
export function cancelInvoice(id: string): Back {
  const invoice = need('invoices', id)
  if (openOf(invoice) !== invoiceTotals(invoice).gross || invoice.no === '') throw new Refused('hasPayment', { number: invoice.no })
  const no = nextNumber()
  const cancellation: Invoice = { id: no, no, customer: invoice.customer, date: today(), due: today(), sent: today(), cancels: id, lines: invoice.lines.map((line) => ({ ...line, qty: -line.qty })) }
  return write((to) => {
    to.put('invoices', cancellation)
    to.put('entries', { ...postInvoice(cancellation), by: 'nele', at: stamp() })
  })
}

/** The next letter for each: a payment reminder, then a second one. Invoices of one customer share a letter, that is the page's part. */
export function sendReminder(ids: readonly string[]): Back {
  if (ids.length === 0) throw new Refused('nothingChosen')
  return write((to) => {
    for (const id of ids) {
      const invoice = need('invoices', id)
      if (invoiceState(invoice) !== 'overdue') throw new Refused('notOverdue', { number: invoice.no })
      if (invoice.reminders?.includes(today())) throw new Refused('remindedToday', { number: invoice.no })
      to.patch('invoices', id, { reminders: [...(invoice.reminders ?? []), today()] })
    }
  })
}

/** The customer paid at the counter: cash to receivables. What is missing may be a discount we grant. */
export function recordPayment(id: string, amount: number, rest: 'open' | 'discount' = 'open'): Back {
  const invoice = need('invoices', id)
  const open = openOf(invoice)
  if (open <= 0) throw new Refused('paidMeanwhile', { number: invoice.no })
  if (amount <= 0) throw new Refused('noAmount')
  if (amount > open) throw new Refused('moreThanOpen', { number: invoice.no, open })
  const waived = rest === 'discount' && amount < open ? discountOn(invoice, open - amount) : []
  const settled = sum([amount, ...waived.map((posting) => posting.amount)])
  const entry: Entry = {
    id: freshId('cash'), date: today(), text: invoice.lines[0]?.text ?? '', source: 'cash', of: id, by: 'nele', at: stamp(),
    postings: [{ no: '1000', amount }, ...waived, { no: '1400', amount: -settled, item: id }],
  }
  return write((to) => to.put('entries', entry))
}

/** Level of the last reminder and how late it is, for the letter and the list. */
export const reminderOf = (invoice: Invoice): { level: number; last: string | undefined; late: number } => ({ level: invoice.reminders?.length ?? 0, last: invoice.reminders?.at(-1), late: daysLate(invoice.due) })
