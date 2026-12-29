// What can be done with an invoice, from the draft to the cancellation.
import { addDays, monthOf, sum } from '../rules/money'
import { discountOn, invoiceTotals, postInvoice } from '../rules/posting'
import type { Entry, Invoice } from '../rules/types'
import { books, freshId, isFiled, mustBeCents, need, Refused, stamp, today, write, type Back } from '../state/books'
import { arrivedFor, customerOf, daysLate, invoiceState, openOf } from '../state/derived'

export type DraftLine = Invoice['lines'][number]

/** The due date the customer's terms give. */
export const dueFor = (customer: string, date: string): string => addDays(date, customerOf(customer)?.days ?? 14)

/** A draft as it begins, not in the books yet: blank, or with the lines of another invoice. */
export function newDraft(id: string, from?: Invoice): Invoice {
  const customer = from?.customer ?? ''
  return { id, no: '', customer, date: today(), due: dueFor(customer, today()), lines: from ? from.lines.map((line) => ({ ...line })) : [], ...(from?.note ? { note: from.note } : {}) }
}
export const createDraft = (id = freshId('draft'), from?: Invoice): Back => write((to) => to.put('invoices', newDraft(id, from)))

export type DraftChange = Partial<Pick<Invoice, 'customer' | 'date' | 'due' | 'lines'>> & { delivered?: string | undefined; note?: string | undefined }

/**
 * What a change makes of a draft, without the books: the page draws it with the key that was pressed. A
 * new customer brings terms and tax; a new date moves the due date until somebody chose another one.
 */
export function changed(before: Invoice, change: DraftChange): Invoice {
  const { dueByHand, delivered, note, ...rest } = { ...before, ...change }
  const agreed = dueFor(rest.customer, rest.date)
  const byHand = change.due === undefined ? dueByHand === true : change.due !== agreed
  return {
    ...rest, due: byHand ? rest.due : agreed,
    lines: change.customer === undefined ? rest.lines : rest.lines.map((line) => taxedFor(line, rest.customer)),
    ...(byHand ? { dueByHand: true } : {}), ...(delivered && delivered !== rest.date ? { delivered } : {}), ...(note?.trim() ? { note } : {}),
  }
}
/** What is sold to a business in another country of the EU has no tax on it. The rate it has at home waits with the line; where nobody has said one it is asked for: a book has another one than a poster. */
export function taxedFor({ home, tax, ...line }: DraftLine, customer: string): DraftLine {
  const known = tax === 'IGL' ? home : tax
  return customerOf(customer)?.vatId === undefined ? { ...line, tax: known } : { ...line, tax: 'IGL', ...(known ? { home: known } : {}) }
}

/** A draft saves itself, also the first time. */
export function saveDraft(row: Invoice): Back {
  if (books.invoices[row.id]) draft(row.id)
  return write((to) => to.put('invoices', row))
}
export const editDraft = (id: string, change: DraftChange): Back => saveDraft(changed(draft(id), change))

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
      ...(line.qty <= 0 ? [{ field: `lines.${index}.quantity`, reason: 'lineQty', named: { line: index + 1 } }] : []),
      ...(line.price <= 0 ? [{ field: `lines.${index}.price`, reason: 'linePrice', named: { line: index + 1 } }] : []),
      ...(line.tax === undefined ? [{ field: `lines.${index}.tax`, reason: 'lineTax', named: { line: index + 1 } }] : []),
    ]),
  ]
}

/** The number the next invoice gets: they run without a gap, cancellations included. */
export function nextNumber(): string {
  const last = Math.max(0, ...Object.values(books.invoices).map(({ no }) => Number(no.slice(-4)) || 0))
  return `RE-${today().slice(0, 4)}-${String(last + 1).padStart(4, '0')}`
}

/** Gives the draft its number and posts it. `number`: the one that was said when it was asked; another one is asked again. `mail`: where this one goes, if not where the customer gets their mail. Final for the visitor: it is asked before, and taken back only by a cancellation. */
export function issueInvoice(id: string, { send = true, mail, number }: { send?: boolean; mail?: string | undefined; number?: string | undefined } = {}): Back {
  const invoice = draft(id)
  const [problem] = draftProblems(invoice)
  if (problem) throw new Refused(problem.reason, problem.named)
  const no = nextNumber()
  if (number !== undefined && number !== no) throw new Refused('numberGone', { number, next: no })
  const { dueByHand: _, ...rest } = invoice
  const issued: Invoice = { ...rest, id: no, no, to: { ...customerOf(rest.customer)!, ...(send && mail?.trim() ? { mail: mail.trim() } : {}) }, ...(send ? { sent: today() } : {}) }
  return write((to) => {
    to.drop('invoices', id)
    to.put('invoices', issued)
    to.put('entries', { ...postInvoice(issued), by: 'nele', at: stamp() })
  })
}

/** One that was issued without sending it goes out now. */
export function sendInvoice(id: string): Back {
  const { sent, no } = need('invoices', id)
  if (no === '') throw new Refused('notIssued')
  if (sent !== undefined) throw new Refused('sentAlready', { number: no })
  return write((to) => to.patch('invoices', id, { sent: today() }))
}

/** A cancellation with a number of its own, that takes the whole invoice back. Final for the visitor. */
export function cancelInvoice(id: string): Back {
  const invoice = need('invoices', id)
  if (openOf(invoice) !== invoiceTotals(invoice).gross || invoice.no === '') throw new Refused('hasPayment', { number: invoice.no })
  if (arrivedFor(invoice)) throw new Refused('moneyCame', { number: invoice.no })
  const no = nextNumber()
  const cancellation: Invoice = { id: no, no, customer: invoice.customer, date: today(), due: today(), sent: today(), cancels: id, lines: invoice.lines.map((line) => ({ ...line, qty: -line.qty })), ...(invoice.to ? { to: invoice.to } : {}) }
  return write((to) => {
    to.put('invoices', cancellation)
    to.put('entries', { ...postInvoice(cancellation), by: 'nele', at: stamp() })
  })
}

/** The next letter for each: a payment reminder, then a second one. Invoices of one customer share a letter: `texts` has it by customer, and it is kept as it went out. */
export function sendReminder(ids: readonly string[], texts: Readonly<Record<string, string>> = {}): Back {
  if (ids.length === 0) throw new Refused('nothingChosen')
  return write((to) => {
    for (const id of ids) {
      const invoice = need('invoices', id)
      if (invoiceState(invoice) !== 'overdue') throw new Refused('notOverdue', { number: invoice.no })
      if (invoice.reminders?.includes(today())) throw new Refused('remindedToday', { number: invoice.no })
      if (arrivedFor(invoice)) throw new Refused('moneyCame', { number: invoice.no })
      const text = texts[invoice.customer]
      if (text !== undefined && text.trim() === '') throw new Refused('noLetter', { customer: customerOf(invoice.customer)?.name ?? '' })
      to.patch('invoices', id, { reminders: [...(invoice.reminders ?? []), today()], ...(text ? { letters: { ...invoice.letters, [today()]: text } } : {}) })
    }
  })
}

/** The customer paid at the counter: cash to receivables. What is missing may be a discount we grant. */
export function recordPayment(id: string, amount: number, rest: 'open' | 'discount' = 'open'): Back {
  const invoice = need('invoices', id)
  const open = openOf(invoice)
  if (open <= 0) throw new Refused('paidMeanwhile', { number: invoice.no })
  mustBeCents(amount)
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
