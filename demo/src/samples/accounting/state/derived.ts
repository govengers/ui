// Everything the pages show that is not a row: open amounts, states, counts, figures. All of it is
// computed from the books, so a confirmed line changes every page at once and nothing can disagree.
import { computed } from 'vue'
import { accounts, suppliers } from '../seed'
import { balanceOf, openItems } from '../rules/ledger'
import { amountOf, isClear } from '../rules/match'
import { addDays, addMonths, daysBetween, lastDayOf, monthOf, percentOf, sum } from '../rules/money'
import { billGross, invoiceTotals } from '../rules/posting'
import { results } from '../rules/result'
import type { Bill, Customer, Entry, Invoice, Line, Note } from '../rules/types'
import { vatFigures, type Figures } from '../rules/vat'
import { books, today } from './books'

export const accountOf = (no: string) => accounts.find((account) => account.no === no)
export const customerOf = (id: string): Customer | undefined => books.customers[id]
export const supplierOf = (id: string) => suppliers.find((supplier) => supplier.id === id)

export const entries = computed(() => Object.values(books.entries))
export const balance = (no: string, until?: string): number => balanceOf(entries.value, no, until)

// ---- Bank ----------------------------------------------------------------------------------------
const newestLast = (a: Line, b: Line): number => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, 'en', { numeric: true })
const lines = computed(() => Object.values(books.lines).sort(newestLast))
/** The questions on a record and their answers, oldest first. */
export const notesOn = (table: Note['on']['table'], id: string): Note[] => Object.values(books.notes).filter((note) => note.on.table === table && note.on.id === id).sort((a, b) => a.at.localeCompare(b.at))
/** The visitor asked and nobody has answered yet. */
export const isWaiting = (line: Line): boolean => !line.reconciled && notesOn('lines', line.id).at(-1)?.from === 'nele'

/** What the visitor asked, nobody has answered, and still matters. Their own answer to somebody waits for nobody. */
export const asked = computed((): Note[] => Object.values(books.notes).filter(({ from, to, id, on }) => {
  if (from !== 'nele' || to === undefined) return false
  const talk = notesOn(on.table, on.id)
  if (talk.at(-1)?.id !== id || talk.at(-2)?.to === 'nele') return false
  return on.table === 'lines' ? books.lines[on.id]?.reconciled === false : on.table === 'bills' ? books.bills[on.id]?.stage === 'returned' : books.entries[on.id] !== undefined
}))
export const waiting = computed(() => lines.value.filter(isWaiting))
export const toReconcile = computed(() => lines.value.filter((line) => !line.reconciled && !isWaiting(line)))
/** Money that came in from somebody nobody could name yet. */
export const unknownPayers = computed(() => lines.value.filter((line) => !line.reconciled && line.amount > 0 && line.match === undefined))
export const reconciled = computed(() => lines.value.filter((line) => line.reconciled).reverse())
export const clear = computed(() => toReconcile.value.filter((line) => isClear(line) && settles(line) && balanceBehind(line)?.fits !== false))

/** Ledger plus the lines that are not reconciled is what the bank says: the proof over the list. `apart` is a line the bank has and we do not, or one we have twice. */
export const bank = computed(() => {
  const left = lines.value.filter((line) => !line.reconciled)
  const [ledger, open, statement] = [balance('1200'), sum(left.map((line) => line.amount)), books.connections['bank']?.balance ?? 0]
  const apart = statement - ledger - open
  return { ledger, open, statement, apart, asOf: lines.value.at(-1)?.date ?? today(), agrees: left.length === 0 && apart === 0 }
})

// ---- Invoices ------------------------------------------------------------------------------------
const receivable = computed(() => openItems(entries.value, '1400'))
export const openOf = (invoice: Pick<Invoice, 'id'>): number => receivable.value.get(invoice.id) ?? 0
export const daysLate = (due: string): number => daysBetween(due, today())

export type InvoiceState = 'draft' | 'open' | 'overdue' | 'paid' | 'cancelled' | 'cancellation'
const cancelled = computed(() => new Set(Object.values(books.invoices).flatMap((invoice) => invoice.cancels ?? [])))
export function invoiceState(invoice: Invoice): InvoiceState {
  if (invoice.no === '') return 'draft'
  if (invoice.cancels !== undefined) return 'cancellation'
  if (cancelled.value.has(invoice.id)) return 'cancelled'
  if (openOf(invoice) === 0) return 'paid'
  return daysLate(invoice.due) > 0 ? 'overdue' : 'open'
}

/** Money that is on the account already: a bank line pays the invoice and waits for a press in Bank. To the books it is still open. */
const arrivals = computed(() => new Map(lines.value.filter((line) => !line.reconciled && settles(line)).flatMap((line) => (line.match?.kind === 'items' ? line.match.items.filter(({ of }) => of === 'invoice').map(({ id, amount }) => [id, { line, amount }] as const) : []))))
export const arrivedFor = (invoice: Pick<Invoice, 'id'>): { line: Line; amount: number } | undefined => arrivals.value.get(invoice.id)

export interface InvoiceRow { row: Invoice; state: InvoiceState; open: number; /** Of that, what has come and is not confirmed yet. */ arrived: number; gross: number; late: number }
export const invoiceRows = computed((): InvoiceRow[] => Object.values(books.invoices)
  .map((row) => ({ row, state: invoiceState(row), open: openOf(row), arrived: arrivedFor(row)?.amount ?? 0, gross: invoiceTotals(row).gross, late: daysLate(row.due) }))
  .sort((a, b) => a.row.due.localeCompare(b.row.due) || a.row.id.localeCompare(b.row.id)))
export const openInvoices = computed(() => invoiceRows.value.filter(({ open }) => open !== 0))
export const overdue = computed(() => openInvoices.value.filter(({ state }) => state === 'overdue'))
/** Late, nothing has come for it, and no letter about it went out today. */
export const canRemind = (invoice: Invoice): boolean => invoiceState(invoice) === 'overdue' && !arrivedFor(invoice) && !invoice.reminders?.includes(today())
/** Nobody gets a letter in the first week, or two of them within a fortnight, or for what has been paid. */
export const patience = { week: 7, pause: 14 } as const
export const toRemind = computed(() => {
  // A letter is to a person, whichever invoice it was about.
  const last = new Map<string, string>()
  for (const { customer, reminders } of Object.values(books.invoices)) for (const day of reminders ?? []) if (day > (last.get(customer) ?? '')) last.set(customer, day)
  return overdue.value.filter(({ row, late, arrived }) => arrived === 0 && late > patience.week && [row.date, last.get(row.customer) ?? row.date].every((day) => daysBetween(day, today()) >= patience.pause))
})

/** What this customer has not paid yet, the oldest first. */
export const openInvoicesOf = (customer: string): InvoiceRow[] => openInvoices.value.filter(({ row }) => row.customer === customer)

/** Who owes since when: the segments of the bar over the invoices, after what has come already. */
const buckets = [{ key: 'notDue', from: -Infinity, to: 0 }, { key: 'days30', from: 1, to: 30 }, { key: 'more', from: 31, to: Infinity }] as const
export type Age = 'arrived' | (typeof buckets)[number]['key']
export const isOfAge = (key: Age, { open, arrived, late }: Pick<InvoiceRow, 'open' | 'arrived' | 'late'>): boolean => {
  if (key === 'arrived') return arrived !== 0
  const { from, to } = buckets.find((bucket) => bucket.key === key)!
  return open - arrived !== 0 && late >= from && late <= to
}
/** What of an invoice belongs to that segment: money for a part of it stands in the first, the rest where its day puts it. */
export const partIn = (key: Age | null, { open, arrived }: Pick<InvoiceRow, 'open' | 'arrived'>): number => (key === null ? open : key === 'arrived' ? arrived : open - arrived)
export const aging = computed(() => (['arrived', ...buckets.map(({ key }) => key)] as const).map((key) => {
  const rows = openInvoices.value.filter((row) => isOfAge(key, row))
  return { key, count: rows.length, amount: sum(rows.map((row) => partIn(key, row))) }
}))

// ---- Bills ---------------------------------------------------------------------------------------
const payable = computed(() => openItems(entries.value, '1600'))
/** What we still owe on a bill, positive. */
export const owedOn = (bill: Pick<Bill, 'id'>): number => 0 - (payable.value.get(bill.id) ?? 0)
/** What the lines that are not reconciled show, by the invoice or bill they belong to: the money has moved, and the books do not know it yet. */
export const moved = computed(() => {
  const all = new Map<string, number>()
  for (const { reconciled, match } of lines.value) if (!reconciled && match?.kind === 'items') for (const { id, amount } of match.items) all.set(id, (all.get(id) ?? 0) + Math.abs(amount))
  return all
})
/** What there is still to pay: what we owe, less what has left the account already. */
export const unpaid = (bill: Pick<Bill, 'id'>): number => Math.max(0, owedOn(bill) - (moved.value.get(bill.id) ?? 0))

/** The entry that stands in the books for a document now: its own, or the one that was written in place of a reversed one. */
export function entryFor(document: string): Entry | undefined {
  let entry = books.entries[`e-${document}`]
  while (entry && books.entries[`c-${entry.id}`]) entry = books.entries[`c-${entry.id}`]
  return entry
}
/** What took that one back, where nothing was written in its place. */
export const reversalFor = (document: string): Entry | undefined => books.entries[`r-${entryFor(document)?.id}`]

export type BillState = 'check' | 'returned' | 'approved' | 'ordered' | 'paid' | 'reversed'
export function billState(bill: Bill): BillState {
  if (bill.stage !== 'approved') return bill.stage
  // Its entry was taken back and none stands for it: nothing is owed, and nothing was paid.
  if (reversalFor(bill.id)) return 'reversed'
  if (owedOn(bill) === 0) return 'paid'
  return books.orders[bill.id] ? 'ordered' : 'approved'
}
export interface BillRow { row: Bill; state: BillState; open: number; gross: number; late: number }
export const billRows = computed((): BillRow[] => Object.values(books.bills)
  .map((row) => ({ row, state: billState(row), open: owedOn(row), gross: billGross(row), late: daysLate(row.due) }))
  .sort((a, b) => a.row.due.localeCompare(b.row.due) || a.row.id.localeCompare(b.row.id)))
export const openBills = computed(() => billRows.value.filter(({ open }) => open !== 0))
/** Approved and paid by us; what the supplier or the card takes by itself is not in the list, and nothing the bank has paid already. */
export const toPay = computed(() => billRows.value.filter(({ row, state }) => state === 'approved' && row.via === undefined && unpaid(row) > 0))
export const toCheck = computed(() => Object.values(books.bills).filter((bill) => bill.stage === 'check').sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)))
export const inbox = computed(() => Object.values(books.receipts).filter((receipt) => receipt.status === 'inbox'))
/** Bills and slips somebody has to look at: the number beside Bills. */
export const documentsToCheck = computed(() => toCheck.value.length + inbox.value.length)

/** The days on which no bank in the euro area pays, Easter aside: no payment here reaches that far. */
const bankHolidays = new Set(['01-01', '05-01', '12-25', '12-26'])
export const isBankingDay = (date: string): boolean => ![0, 6].includes(new Date(date).getUTCDay()) && !bankHolidays.has(date.slice(5))
/** Banks pay on working days: any other day becomes the last one before it. */
export const bankingDay = (date: string): string => (isBankingDay(date) ? date : bankingDay(addDays(date, -1)))
/** What somebody else pays on such a day arrives on the first one after it. */
export const arrivalDay = (date: string): string => (isBankingDay(date) ? date : arrivalDay(addDays(date, 1)))
/** When a bill goes out and with how much: with the discount as long as it holds, else when it is due. */
export function paymentOf(bill: Bill): { on: string; amount: number; saved: number } {
  const now = today()
  // A discount that would end after the due date does not move it.
  const due = bill.discount && bill.discount.until >= now && bill.discount.until < bill.due ? bill.discount.until : bill.due
  const on = bill.payOn ?? (bankingDay(due) > now ? bankingDay(due) : now)
  const open = unpaid(bill)
  const saved = bill.discount && on <= bill.discount.until ? percentOf(open, bill.discount.percent) : 0
  return { on, amount: open - saved, saved }
}

/** Payments whose day has come and that no line of the statement shows yet. */
export const orderedToday = computed(() => {
  const shown = new Set(lines.value.flatMap(({ pays, match }) => [...(pays ? [pays] : []), ...(match?.kind === 'items' ? match.items.map(({ id }) => id) : [])]))
  return Object.values(books.orders).filter((order) => order.on <= today() && !shown.has(order.id)).flatMap((order) => (books.bills[order.id] ? [{ order, bill: books.bills[order.id]! }] : []))
})

/** The document a match gives more than is open on it, as a sentence below `accounting.refused`: it was paid meanwhile, all of it or a part. */
export function overdrawn({ match }: Line): { key: 'paidMeanwhile' | 'moreThanOpen'; named: { number: string; open: number } } | undefined {
  for (const { of, id, amount } of match?.kind === 'items' ? match.items : []) {
    const open = Math.abs(of === 'invoice' ? openOf({ id }) : owedOn({ id }))
    if (Math.abs(amount) > open) return { key: open === 0 ? 'paidMeanwhile' : 'moreThanOpen', named: { number: of === 'invoice' ? id : (books.bills[id]?.no ?? id), open } }
  }
  return undefined
}
/** Whether a line's match still fits: the invoice may have been paid meanwhile. */
export function settles(line: Line): boolean {
  const { match } = line
  if (match === undefined || amountOf(match, line, books.receipts) !== line.amount) return false
  if (match.kind === 'receipt') return books.receipts[match.id]?.status === 'inbox'
  return overdrawn(line) === undefined
}

/** The day a debt was settled for: wages, tax and the card leave in the month after, social security in the same one. */
const closingOf = (no: string, date: string): string => (no === '1742' ? lastDayOf(monthOf(date)) : lastDayOf(addMonths(monthOf(date), -1)))
/** What the account held when the line that settles it came about, without the line itself. A line that rests on a balance is certain only as long as the two are the same. */
export function balanceBehind(line: Line): { no: string; date: string; amount: number; fits: boolean } | undefined {
  if (line.how !== 'balance' || line.match?.kind !== 'account') return undefined
  const { no } = line.match
  const date = closingOf(no, line.date)
  // The tax office takes what the return for the month before said; no account held it.
  const amount = no === '1780' ? -(books.periods[monthOf(date)]?.figures?.['83'] ?? 0) : balanceOf(entries.value.filter(({ id }) => id !== `e-${line.id}`), no, date)
  return { no, date, amount, fits: amount === line.amount }
}

// ---- Result, periods ----------------------------------------------------------------------------
/** The month before this one: the VAT return for it is the next that is due. */
export const monthDue = computed(() => addMonths(monthOf(today()), -1))
export const result = computed(() => results(entries.value))
/** The fields of the VAT return as the books stand now. What was sent stands in the period. */
export const figuresOf = (month: string): Figures => vatFigures(entries.value, month)
/** The bills that are not in the books yet, those a colleague was asked about included; a second copy of one is none. */
export const outstanding = computed(() => Object.values(books.bills).filter(({ stage, duplicateOf }) => stage !== 'approved' && duplicateOf === undefined).sort((a, b) => a.date.localeCompare(b.date)))
export const outstandingIn = (month: string): Bill[] => outstanding.value.filter(({ date }) => monthOf(date) === month)
/** What November (or any month) still misses before its figures are final. */
export function missingIn(month: string): { lines: number; bills: number } {
  return {
    lines: lines.value.filter((line) => !line.reconciled && monthOf(line.date) === month).length,
    bills: outstandingIn(month).length,
  }
}
/** What waits elsewhere and belongs on this account: bills nobody has checked, and on the bank the lines that are not reconciled. */
export function missingOn(no: string, { from, to }: { from: string; to: string }): { bills: Bill[]; lines: Line[] } {
  const inside = ({ date }: { date: string }): boolean => date >= from && date <= to
  return {
    bills: outstanding.value.filter((bill) => bill.account === no && inside(bill)),
    lines: no === '1200' ? lines.value.filter((line) => !line.reconciled && inside(line)) : [],
  }
}
/** Questions to the visitor nobody has answered. */
export const openQuestions = computed(() => {
  const last = new Map<string, Note>()
  for (const note of Object.values(books.notes).sort((a, b) => a.at.localeCompare(b.at))) last.set(`${note.on.table}:${note.on.id}`, note)
  return [...last.values()].filter((note) => note.to === 'nele')
})

// ---- What was sold ------------------------------------------------------------------------------
export interface Sold { line: Invoice['lines'][number]; on: string; customer: string }
/** What stood on an invoice before, each thing once with its last quantity and price: there is no other price list. */
export const sold = computed((): Sold[] => {
  const known = new Map<string, Sold>()
  for (const { no, cancels, date, customer, lines: rows } of Object.values(books.invoices).sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no))) {
    if (no === '' || cancels !== undefined || cancelled.value.has(no)) continue
    for (const line of rows) if (!known.has(line.text)) known.set(line.text, { line, on: date, customer })
  }
  return [...known.values()]
})
