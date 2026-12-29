// The rows of the books. A row is never changed in place: a command puts a new one in its place
// (state/books.ts), so every one of them can be taken back.
import type * as seed from '../seed'
import type { Customer, Tax } from '../seed'

export type { Account, Customer, PaperLine, Tax } from '../seed'
export type Person = 'nele' | 'jonas' | 'ines'

/** One side of an entry: debit positive, credit negative. */
export interface Posting {
  no: string
  amount: number
  /** On 1400 the invoice's number, on 1600 the bill's id: what is open is the sum of these. */
  item?: string
  /** The tax code it was booked with, and its share of what stands on the tax account: an entry of several parts has one line of tax for all of them. */
  taxed?: { tax: Tax; amount: number }
}

/** What an entry was made from. */
export type Source = 'import' | 'invoice' | 'bill' | 'receipt' | 'line' | 'cash' | 'payroll' | 'assets' | 'correction'

export interface Entry {
  id: string
  date: string
  text: string
  source: Source
  /** The id of the document in its table; for a correction the entry it corrects. */
  of: string
  /** Add up to nothing. */
  postings: readonly Posting[]
  /** A monthly total of the previous software: it has no document. */
  total?: true
  by?: Person
  at?: string
  /** The entry this one takes back. */
  reverses?: string
  /** The VAT month it belongs to when that is not the month of its date: a correction of a filed month. */
  taxMonth?: string
  /** What stood here before, oldest first. */
  before?: readonly { at: string; by: Person; postings: readonly Posting[] }[]
}

/** `tax` is missing while nobody could read the rate that was pasted: it is asked for before the invoice goes out, never made up. */
export interface InvoiceLine extends Omit<seed.Line, 'tax'> { tax?: seed.Line['tax'] | undefined; /** The rate it has at home, while its customer is one abroad. */ home?: seed.Line['tax'] | undefined }

export interface Invoice extends Omit<seed.Invoice, 'no' | 'draft' | 'lines'> {
  lines: InvoiceLine[]
  /** The number once it is issued, before that `draft-1`. */
  id: string
  /** Empty while it is a draft. */
  no: string
  sent?: string
  /** The day it was handed over, where that is not the date of the invoice. */
  delivered?: string
  /** A sentence of ours under the sums. */
  note?: string
  /** Who got it, as it was on the day it was issued: a customer who moves changes no paper that is out. */
  to?: Customer
  /** What the reminder of a day said, when it was sent from here. */
  letters?: Record<string, string>
  /** The due date was set by hand: a new date does not move it. */
  dueByHand?: true
  /** This is a cancellation: the invoice it takes back. */
  cancels?: string
}

export interface Bill extends Omit<seed.Bill, 'status'> {
  /** What a person decided. Ordered and paid follow from the orders and the entries (`billState`). */
  stage: 'check' | 'returned' | 'approved'
  /** When it is to be paid, when a person chose a day. */
  payOn?: string
  /** The lines of the document as they stand on it. */
  lines: readonly seed.PaperLine[]
  /** How it came in; the ones that were there before 01.11. or were typed have none. */
  reading?: Reading
  /** Another bill has its number, and a person has said that both are to be paid. */
  another?: true
  /** What the document said in the fields a person corrected. */
  read?: Partial<Record<BillField, string | number>>
}

export type BillField = 'supplier' | 'no' | 'date' | 'due' | 'net' | 'vat' | 'account'
export interface Reading {
  from: 'mail' | 'scan' | 'upload'
  arrived: string
  /** The paper names no day: 14 days were taken. */
  noDue?: true
  /** Who found the day out since. The paper still names none. */
  dueFrom?: Person
}

export type Receipt = seed.Receipt

export interface MatchItem { of: 'invoice' | 'bill'; id: string; amount: number }

/** What a bank line is matched with. */
export type Match =
  /** Invoices and bills it settles; an amount has the sign of the line. `rest` is the part that is settled and never arrives, `of` the one of them it is taken from. */
  | { kind: 'items'; items: readonly MatchItem[]; rest?: { why: 'discount' | 'fee'; of: string; postings: readonly Posting[] } }
  | { kind: 'receipt'; id: string }
  /** Straight to an account; `tax` takes the VAT out of the amount. */
  | { kind: 'account'; no: string; text: string; tax?: seed.Tax; split?: readonly Posting[] }

/** Where a proposal comes from. `answer`: a colleague told. `aside`: the visitor did not want the proposal. */
export type How = seed.How | 'answer' | 'aside'

/** A line of the bank statement. Why it is matched the way it is says rules/reason.ts. */
export interface Line extends Omit<seed.BankLine, 'match' | 'how' | 'why'> {
  match?: Match
  how: How
  /** The bill whose order this payment is, as the bank sent it. What becomes of the proposal, it is not sent again. */
  pays?: string
}

export interface Rule {
  id: string
  /** The bank's text contains this. */
  contains: string
  account: string
  tax: seed.Tax
}

/** A question on a record, or the answer to it. */
export interface Note {
  id: string
  on: { table: 'lines' | 'entries' | 'bills'; id: string }
  from: Person
  /** Whose turn it is after this one. */
  to?: Person
  at: string
  text: string
  /** A text of the script: its key below `accounting.said`, so that it speaks both languages. */
  key?: string
}

/** A payment the bank was told to make. */
export interface Order {
  /** The bill's id. */
  id: string
  on: string
  /** What leaves the account. */
  amount: number
  /** What the discount saves, and what it takes back from cost and input tax. */
  saved: number
  waived: readonly Posting[]
  at: string
}

/** A return as it went out: when, the number of its receipt, and its figures by field of the form. */
export interface SentReturn {
  filedAt: string
  ticket: string
  figures: Readonly<Record<string, number>>
}
/** A month; once it is filed, with the return the tax office goes by. */
export interface Period extends Partial<SentReturn> {
  /** yyyy-mm */
  id: string
  state: 'open' | 'filed'
  /** What went out before that one, the first first: a corrected return wipes out none of them. */
  earlier?: readonly SentReturn[]
  /** Entries of a later day that count for this month and went out with it: they are as final as its own. */
  late?: readonly string[]
}

/** A payment that leaves by itself: wages, rent, the loan. */
export interface Standing {
  id: string
  date: string
  amount: number
}

export interface Connection {
  id: 'bank'
  /** The bank wants to be asked again after this day. */
  until: string
  fetchedAt: string
  /** What the bank says is on the account: its word, never worked out from the lines. */
  balance: number
}
