// The books on the morning the visitor sits down: ten months as totals from the previous software, the
// balances and open items it handed over, and every document since 01.11.2026 as an entry.
import * as seed from '../seed'
import { lastDayOf, percentOf, sum } from './money'
import { billGross, invoiceTotals, postBill, postInvoice, postLine, postReceipt } from './posting'
import type { Bill, Connection, Customer, Entry, Invoice, Line, Match, Note, Period, Person, Posting, Receipt, Rule } from './types'
import { vatFigures } from './vat'

export interface Rows {
  customers: Customer[]
  lines: Line[]
  invoices: Invoice[]
  bills: Bill[]
  receipts: Receipt[]
  entries: Entry[]
  periods: Period[]
  rules: Rule[]
  notes: Note[]
  connections: Connection[]
}

const months = Array.from({ length: 10 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`)
const isRevenue = (no: string): boolean => no.startsWith('8')

/** One entry per month: what each account of the result took up. 9000 holds the other side until the balances arrive. */
const history: Entry[] = months.map((month, index) => {
  const postings = Object.entries(seed.months2026).map(([no, row]) => ({ no, amount: (isRevenue(no) ? -1 : 1) * (row[index] ?? 0) })).filter(({ amount }) => amount !== 0)
  return {
    id: `m-${month}`, date: lastDayOf(month), text: 'Monthly total from the previous software', source: 'import', of: month, total: true,
    postings: [...postings, { no: '9000', amount: -sum(postings.map(({ amount }) => amount)) }],
  }
})

const vatOctober = vatFigures(history, '2026-10')['83'] ?? 0

const invoices: Invoice[] = seed.invoices.map(({ draft, no, ...invoice }) => (draft ? { ...invoice, id: 'draft-1', no: '' } : { ...invoice, id: no, no, sent: invoice.date, to: seed.customers.find(({ id }) => id === invoice.customer)! }))
const isEarly = (invoice: Invoice): boolean => invoice.no !== '' && invoice.date < '2026-11-01'

function balancesHandedOver(): Entry {
  const receivables: Posting[] = invoices.filter(isEarly).map((invoice) => ({ no: '1400', amount: invoiceTotals(invoice).gross, item: invoice.id }))
  const known = [...Object.entries(seed.opening).map(([no, amount]) => ({ no, amount })), ...receivables, { no: '1789', amount: -vatOctober }]
  const result = -sum(history.flatMap((entry) => entry.postings.filter(({ no }) => no !== '9000').map(({ amount }) => amount)))
  // Retained earnings are what is left once this year's result is taken out.
  const all = [...known, { no: '0860', amount: result - sum(known.map(({ amount }) => amount)) }]
  return {
    id: 'opening', date: '2026-10-31', text: 'Balances from the previous software', source: 'import', of: '2026-10', total: true,
    postings: [...all, { no: '9000', amount: -sum(all.map(({ amount }) => amount)) }],
  }
}

const flags: Record<string, NonNullable<Bill['reading']>['flag']> = { net: 'price', no: 'copy', due: 'noDue' }
const bills: Bill[] = seed.bills.map(({ status, ...bill }) => {
  const reading = seed.readings[bill.id]
  const flag = flags[reading?.flag?.field ?? '']
  return {
    ...bill, stage: status === 'check' ? 'check' : 'approved',
    ...(reading ? { reading: { from: reading.from as 'mail' | 'scan', arrived: reading.arrived, lines: reading.lines, ...(flag ? { flag } : {}) } } : {}),
  }
})

/** The seed names what a line settles; the books name the amount too. */
function matchOf(match: seed.Match): Match {
  if (match.kind === 'invoice') return { kind: 'items', items: match.items.map(({ no, amount }) => ({ of: 'invoice', id: no, amount })), ...(match.discount ? { rest: { why: 'discount', postings: [{ no: '8736', amount: match.discount.net }, { no: '1776', amount: match.discount.vat }] } } : {}) }
  if (match.kind === 'bill') return { kind: 'items', items: match.ids.map((id) => ({ of: 'bill', id, amount: -billGross(bills.find((bill) => bill.id === id)!) })) }
  return match
}
/** What the application learns when Jonas answers about line t29. */
export const answers: Record<string, { from: Person; text: string; match: Match }> = Object.fromEntries(Object.entries(seed.replies).map(([line, reply]) => [line, { from: reply.from as Person, text: reply.text, match: matchOf(seed.storyMatch) }]))

const lines: Line[] = seed.bankLines.map(({ match, why: _, ...line }) => ({
  ...line,
  // The tax office takes what the return for October said.
  amount: line.id === 't06' ? -vatOctober : line.amount,
  ...(match ? { match: matchOf(match) } : {}),
}))

const { payroll, depreciation } = seed
const social = payroll.gross - payroll.net - payroll.wageTax + payroll.employer
const monthEnd: Entry[] = [
  {
    id: 'payroll-11', date: payroll.date, text: 'Payroll November', source: 'payroll', of: '2026-11',
    postings: [{ no: '4120', amount: payroll.gross }, { no: '4130', amount: payroll.employer }, { no: '1740', amount: -payroll.net }, { no: '1741', amount: -payroll.wageTax }, { no: '1742', amount: -social }],
  },
  {
    id: 'depreciation-11', date: depreciation.date, text: 'Depreciation November', source: 'assets', of: '2026-11',
    postings: [{ no: '4830', amount: depreciation.machinery + depreciation.office }, { no: '0210', amount: -depreciation.machinery }, { no: '0420', amount: -depreciation.office }],
  },
]

function placedEntry(line: Line): Entry[] {
  return !line.placed || line.match === undefined || line.match.kind === 'receipt' ? [] : [postLine(line, line.match)]
}

/** The tenth of the next month, moved past a weekend; the return went out the working day before. */
const filedAt: Record<string, string> = {
  '2026-01': '2026-02-09', '2026-02': '2026-03-09', '2026-03': '2026-04-09', '2026-04': '2026-05-08', '2026-05': '2026-06-09',
  '2026-06': '2026-07-09', '2026-07': '2026-08-07', '2026-08': '2026-09-09', '2026-09': '2026-10-09', '2026-10': '2026-11-09',
}

/** Fresh rows for every start: nothing of an earlier visit can hang on them. */
export function startRows(): Rows {
  return {
    customers: seed.customers, lines, invoices, bills,
    receipts: [...seed.receipts],
    entries: [
      ...history, balancesHandedOver(),
      ...invoices.filter((invoice) => invoice.no !== '' && !isEarly(invoice)).map(postInvoice),
      ...bills.filter((bill) => bill.stage === 'approved').map(postBill),
      ...seed.receipts.filter((receipt) => receipt.status === 'posted').map(postReceipt),
      ...monthEnd, ...lines.flatMap(placedEntry),
    ],
    periods: [
      ...months.map((month): Period => ({ id: month, state: 'filed', filedAt: filedAt[month]!, ticket: `import-${month}`, figures: vatFigures(history, month) })),
      { id: '2026-11', state: 'open' }, { id: '2026-12', state: 'open' }, { id: '2027-01', state: 'open' },
    ],
    rules: [
      { id: 'rule-insurance', contains: 'BETRIEBSHAFTPFLICHT', account: '4360', tax: 'none' },
      { id: 'rule-trade-tax', contains: 'GEWERBESTEUER', account: '4320', tax: 'none' },
      { id: 'rule-bank-charges', contains: 'ENTGELTABSCHLUSS', account: '4970', tax: 'none' },
    ],
    notes: seed.questions.map((question, index) => ({ id: `note-${index + 1}`, on: { table: 'entries', id: `e-${question.on}` }, from: 'ines', to: 'nele', at: `${question.date}T16:20`, text: question.text, key: question.on })),
    connections: [{ id: 'bank', until: '2026-12-14', fetchedAt: '2026-12-08T07:10' }],
  }
}

/** The books of a company that starts today: the chart of accounts, the people it works for, and nothing in it. */
export function emptyRows(): Rows {
  return {
    customers: seed.customers, lines: [], invoices: [], bills: [], receipts: [], entries: [], rules: [], notes: [],
    periods: ['2026-12', '2027-01'].map((id) => ({ id, state: 'open' })),
    connections: [{ id: 'bank', until: '2027-06-06', fetchedAt: '2026-12-08T07:10' }],
  }
}
