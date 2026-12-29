// From a document to its entry: the posting rules of the chart SKR03. Every function answers postings
// that add up to nothing; nothing here reads or writes the books.
import type { Customer, Line as InvoiceLine } from '../seed'
import { addDays, lineSum, percentOf, sum, taxWithin } from './money'
import type { Bill, Entry, Invoice, Line, Match, Posting, Receipt, Tax } from './types'

export type SalesTax = InvoiceLine['tax']

/** Per kind of sale: the revenue account, the account of its tax, the rate. */
export const sales = {
  U19: { revenue: '8400', tax: '1776', rate: 19 },
  U7: { revenue: '8300', tax: '1771', rate: 7 },
  IGL: { revenue: '8125', tax: '', rate: 0 },
} as const satisfies Record<SalesTax, { revenue: string; tax: string; rate: number }>

/** The input tax a purchase with this code brings, and its rate. */
const inputTax: Partial<Record<Tax, { no: string; rate: number }>> = { V19: { no: '1576', rate: 19 }, V7: { no: '1571', rate: 7 } }
/** Tax the buyer owes and may claim in the same return: purchases in the EU, and services from there. */
const bothWays: Partial<Record<Tax, { claimed: string; owed: string }>> = { IGE: { claimed: '1574', owed: '1774' }, RC: { claimed: '1577', owed: '1787' } }

const bothAccounts: ReadonlySet<string> = new Set(Object.values(bothWays).flatMap(({ claimed, owed }) => [claimed, owed]))
/** What an entry is about: the amount on its paper. Tax that is owed and claimed in one go stands on both sides and on no paper. */
export const amountOfEntry = ({ postings }: Pick<Entry, 'postings'>): number => sum(postings.filter(({ no }) => !bothAccounts.has(no)).map(({ amount }) => Math.max(amount, 0)))

export const rateOf = (tax: Tax): number => (tax === 'U19' || tax === 'U7' || tax === 'IGL' ? sales[tax].rate : (inputTax[tax]?.rate ?? 0))

export interface InvoiceTotals {
  net: number
  vat: number
  gross: number
  byTax: { tax: SalesTax; net: number; vat: number }[]
}

/** The tax is taken from the sum per rate, never line by line. */
export function invoiceTotals(invoice: Pick<Invoice, 'lines'>): InvoiceTotals {
  const byTax = (['U7', 'U19', 'IGL'] as const).flatMap((tax) => {
    const lines = invoice.lines.filter((line) => line.tax === tax)
    const net = sum(lines.map(lineSum))
    return lines.length === 0 ? [] : [{ tax, net, vat: percentOf(net, sales[tax].rate) }]
  })
  // A line without a rate counts without a tax, as in the editor. It cannot be issued.
  const net = sum(invoice.lines.map(lineSum))
  const vat = sum(byTax.map((row) => row.vat))
  return { net, vat, gross: net + vat, byTax }
}

export function postInvoice(invoice: Invoice): Entry {
  const { gross, byTax } = invoiceTotals(invoice)
  return {
    id: `e-${invoice.id}`, date: invoice.date, text: invoice.lines[0]?.text ?? '', source: 'invoice', of: invoice.id,
    postings: [
      { no: '1400', amount: gross, item: invoice.cancels ?? invoice.id },
      ...byTax.flatMap(({ tax, net, vat }) => [{ no: sales[tax].revenue, amount: -net }, ...(vat === 0 ? [] : [{ no: sales[tax].tax, amount: -vat }])]),
    ],
  }
}

export const billGross = (bill: Pick<Bill, 'net' | 'vat'>): number => bill.net + bill.vat

export function postBill(bill: Bill): Entry {
  return {
    id: `e-${bill.id}`, date: bill.date, text: bill.text, source: 'bill', of: bill.id,
    postings: [
      { no: bill.account, amount: bill.net, taxed: { tax: bill.tax, amount: bothWays[bill.tax] ? 0 : bill.vat } },
      ...purchaseTax(bill.tax, bill.net, bill.vat),
      // What the card paid is owed to the card, not to the supplier.
      bill.via === 'card' ? { no: '1730', amount: -billGross(bill) } : { no: '1600', amount: -billGross(bill), item: bill.id },
    ],
  }
}

function purchaseTax(tax: Tax, net: number, vat: number): Posting[] {
  const both = bothWays[tax]
  if (both !== undefined) return [{ no: both.claimed, amount: percentOf(net, 19) }, { no: both.owed, amount: -percentOf(net, 19) }]
  const input = inputTax[tax]
  return input === undefined || vat === 0 ? [] : [{ no: input.no, amount: vat }]
}

export function postReceipt(receipt: Receipt): Entry {
  return {
    id: `e-${receipt.id}`, date: receipt.date, text: receipt.text, source: 'receipt', of: receipt.id,
    postings: [{ no: receipt.account, amount: receipt.net, taxed: { tax: receipt.tax, amount: bothWays[receipt.tax] ? 0 : receipt.vat } }, ...purchaseTax(receipt.tax, receipt.net, receipt.vat), { no: receipt.paidBy, amount: -(receipt.net + receipt.vat) }],
  }
}

/** What stands against the bank for this match, still without looking whether it adds up to the line. */
export function postMatch(match: Exclude<Match, { kind: 'receipt' }>, line: Pick<Line, 'amount'>): Posting[] {
  if (match.kind === 'items') {
    return [
      ...match.items.map(({ of, id, amount }) => ({ no: of === 'invoice' ? '1400' : '1600', amount: -amount, item: id })),
      ...(match.rest?.postings ?? []),
    ]
  }
  if (match.split) return [...match.split]
  const tax = match.tax ?? 'none'
  if (bothWays[tax] !== undefined) return [{ no: match.no, amount: -line.amount, taxed: { tax, amount: 0 } }, ...purchaseTax(tax, -line.amount, 0)]
  const vat = taxWithin(-line.amount, rateOf(tax))
  const account = tax in sales ? sales[tax as SalesTax].tax : inputTax[tax]?.no
  return [{ no: match.no, amount: -line.amount - vat, taxed: { tax, amount: vat } }, ...(vat === 0 || !account ? [] : [{ no: account, amount: vat }])]
}

/** The entry of a bank line. A receipt has its own, which already takes the money from the bank. */
export function postLine(line: Line, match: Exclude<Match, { kind: 'receipt' }>): Entry {
  return {
    id: `e-${line.id}`, date: line.date, text: `${line.party}, ${line.text}`, source: 'line', of: line.id,
    postings: [{ no: '1200', amount: line.amount }, ...postMatch(match, line)],
  }
}

const discountGranted: Record<SalesTax, string> = { U19: '8736', U7: '8731', IGL: '8125' }

/** The last day on which a customer may take the discount: as agreed, but not after the whole amount is due. */
export function discountUntil({ date, due }: Pick<Invoice, 'date' | 'due'>, { days }: Pick<NonNullable<Customer['discount']>, 'days'>): string {
  const agreed = addDays(date, days)
  return agreed < due ? agreed : due
}

/** A discount the customer took: it takes revenue and tax back in the shares of the invoice's rates. */
export function discountOn(invoice: Pick<Invoice, 'lines'>, amount: number): Posting[] {
  const { gross, byTax } = invoiceTotals(invoice)
  let left = amount
  return byTax.flatMap(({ tax, net, vat }, index) => {
    const share = index === byTax.length - 1 ? left : Math.round((amount * (net + vat)) / gross)
    left -= share
    const inside = taxWithin(share, sales[tax].rate)
    return [{ no: discountGranted[tax], amount: share - inside }, ...(inside === 0 ? [] : [{ no: sales[tax].tax, amount: inside }])]
  })
}

/** A discount we took: less cost, and less input tax to claim. Where the buyer owes the tax too, less of both. */
export function discountFrom(bill: Pick<Bill, 'tax' | 'account'>, amount: number): Posting[] {
  if (bothWays[bill.tax] !== undefined) return [{ no: bill.account, amount: -amount }, ...purchaseTax(bill.tax, -amount, 0)]
  if (bill.tax !== 'V19') return [{ no: bill.account, amount: -amount }]
  const inside = taxWithin(amount, 19)
  return [{ no: '3736', amount: inside - amount }, { no: '1576', amount: -inside }]
}

/** The mirror of an entry, on another day. */
export function mirror(entry: Entry, date: string): Entry {
  return {
    id: `r-${entry.id}`, date, text: entry.text, source: 'correction', of: entry.id, reverses: entry.id,
    taxMonth: entry.taxMonth ?? entry.date.slice(0, 7),
    postings: entry.postings.map(({ taxed, ...posting }) => ({ ...posting, amount: -posting.amount, ...(taxed && { taxed: { ...taxed, amount: -taxed.amount } }) })),
  }
}
