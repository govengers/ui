// Bank lines: what a match is worth, which proposals are safe to take together, and what could be
// meant when there is none.
import { sum } from './money'
import { billGross } from './posting'
import type { Bill, Invoice, Line, Match, Receipt, Rule } from './types'

/** Document number, rule or an equal balance: nothing here is a guess. Amount-only matches and answers are looked at one by one. */
const sure = new Set<Line['how']>(['number', 'rule', 'balance'])
export const isClear = (line: Line): boolean => !line.reconciled && line.match !== undefined && sure.has(line.how)

/** What of the line a match explains; the rest is still open. */
export function amountOf(match: Match, line: Pick<Line, 'amount'>, receipts: Readonly<Record<string, Receipt>>): number {
  if (match.kind === 'items') return sum(match.items.map((item) => item.amount)) - sum((match.rest?.postings ?? []).map((posting) => posting.amount))
  if (match.kind === 'receipt') return -(receipts[match.id] ? receipts[match.id]!.net + receipts[match.id]!.vat : 0)
  return match.split ? -sum(match.split.map((posting) => posting.amount)) : line.amount
}

export interface Candidate {
  of: 'invoice' | 'bill'
  id: string
  /** With the sign of the bank line it would settle. */
  open: number
}

/** Open invoices for money that came, open bills for money that went; the nearest amount first, then the oldest. */
export function candidates(line: Pick<Line, 'amount'>, open: { invoices: readonly { row: Invoice; open: number }[]; bills: readonly { row: Bill; open: number }[] }): Candidate[] {
  const all: (Candidate & { date: string })[] = line.amount >= 0
    ? open.invoices.map(({ row, open: amount }) => ({ of: 'invoice', id: row.id, open: amount, date: row.date }))
    : open.bills.map(({ row, open: amount }) => ({ of: 'bill', id: row.id, open: -amount, date: row.date }))
  return all.sort((a, b) => Math.abs(a.open - line.amount) - Math.abs(b.open - line.amount) || a.date.localeCompare(b.date)).map(({ date: _, ...candidate }) => candidate)
}

export const contains = (line: Pick<Line, 'text'>, word: string): boolean => line.text.toUpperCase().includes(word.toUpperCase())
/** The proposal a rule makes for a line that has none. */
export function byRule(line: Line, rules: readonly Rule[]): Match | undefined {
  const rule = rules.find((each) => contains(line, each.contains))
  return rule && { kind: 'account', no: rule.account, text: line.party, ...(rule.tax === 'none' ? {} : { tax: rule.tax }) }
}

/** The word of the bank's text a rule would hang on: the longest one without a figure, "ENTGELTABSCHLUSS". */
export function wordFor(line: Pick<Line, 'text' | 'party'>): string {
  const words = line.text.split(/[\s,]+/).filter((word) => /^\p{L}[\p{L}/-]{3,}$/u.test(word))
  return words.sort((a, b) => b.length - a.length)[0] ?? line.party
}

/** The settled bill or invoice paid in full, as a match for the line that pays it. */
export const payment = (bill: Bill, amount = billGross(bill)): Match => ({ kind: 'items', items: [{ of: 'bill', id: bill.id, amount: -amount }] })
