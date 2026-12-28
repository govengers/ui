// Why a line is matched the way it is, in words. A reason is a key below `accounting.reason` and what
// it names; every figure in it is read from the books at that moment. Nothing here says how sure it is.
import { addDays, sum } from '../rules/money'
import type { Line, Match, MatchItem } from '../rules/types'
import { books } from './books'
import { customerOf, entries, notesOn } from './derived'

/** Amounts are cents, dates yyyy-mm-dd: the page writes them in its language (parts/words.ts). */
export interface Say { key: string; named?: Record<string, string | number> }

const invoiceOf = (id: string) => books.invoices[id]
const short = (no: string): string => no.slice(-4)

/** The line of a proposal in the list: "Invoice RE-2026-0187, 2 % discount". */
export function proposalOf(line: Line, match = line.match): Say {
  if (match === undefined) return { key: line.how === 'aside' ? 'aside' : 'none' }
  if (match.kind === 'receipt') return { key: 'receipt', named: { text: books.receipts[match.id]?.text ?? '' } }
  if (match.kind === 'account') return { key: line.how === 'rule' ? 'rule' : 'account', named: { account: match.no } }
  const [first, second] = match.items
  if (first === undefined) return { key: 'none' }
  if (first.of === 'bill') return { key: match.items.length > 1 ? 'bills' : 'bill', named: { number: books.bills[first.id]?.no ?? '', text: books.bills[first.id]?.text ?? '', count: match.items.length } }
  if (second !== undefined) return { key: match.items.length > 2 ? 'invoicesMany' : 'invoicesTwo', named: { first: short(first.id), second: short(second.id), count: match.items.length } }
  if (match.rest?.why === 'discount') return { key: 'invoiceDiscount', named: { number: first.id, percent: percentOn(first) } }
  return { key: isPart(first) ? 'invoicePart' : 'invoice', named: { number: first.id } }
}

const openBefore = (item: MatchItem): number => sum(entries.value.flatMap((entry) => (entry.of === item.id || entry.id === 'opening' ? entry.postings.filter((posting) => posting.item === item.id && posting.amount > 0).map((posting) => posting.amount) : [])))
const isPart = (item: MatchItem): boolean => item.amount < openBefore(item)
function percentOn(item: MatchItem): number {
  return customerOf(invoiceOf(item.id)?.customer ?? '')?.discount?.percent ?? 0
}

/** The full sentence beside the entry. */
export function reasonOf(line: Line): Say {
  const { match, how } = line
  if (match === undefined) return { key: how === 'aside' ? 'aside' : 'unknownPayer', named: { amount: line.amount } }
  if (how === 'answer') return { key: 'answer', named: { note: notesOn('lines', line.id).at(-1)?.id ?? '' } }
  if (how === 'hand') return { key: 'hand' }
  if (match.kind === 'receipt') return receiptReason(line)
  if (match.kind === 'account') return how === 'rule' ? ruleReason(line, match) : { key: 'balance', named: { account: match.no, date: match.no === '1730' || match.no === '1740' ? '2026-11-30' : line.date } }
  return match.items[0]?.of === 'bill' ? billReason(line, match) : invoiceReason(line, match)
}

function receiptReason(line: Line): Say {
  const before = Object.values(books.lines).filter((other) => other.placed && other.party === line.party && other.date < line.date).at(-1)
  const receipt = before?.match?.kind === 'receipt' ? books.receipts[before.match.id] : undefined
  return receipt ? { key: 'receiptAgain', named: { amount: -line.amount, date: before!.date, account: receipt.account } } : { key: 'receipt', named: { amount: -line.amount } }
}

function ruleReason(line: Line, match: Extract<Match, { kind: 'account' }>): Say {
  const rule = Object.values(books.rules).find(({ contains }) => line.text.toUpperCase().includes(contains.toUpperCase()))
  const times = entries.value.filter((entry) => entry.postings.some(({ no }) => no === match.no)).length
  return { key: 'rule', named: { contains: rule?.contains ?? '', account: match.no, times } }
}

function billReason(line: Line, match: Extract<Match, { kind: 'items' }>): Say {
  const bill = books.bills[match.items[0]!.id]
  if (books.orders[match.items[0]!.id]) return { key: 'ordered', named: { number: bill?.no ?? '', date: books.orders[match.items[0]!.id]!.at.slice(0, 10) } }
  return { key: line.how === 'amount' ? 'billAmount' : 'billNumber', named: { number: bill?.no ?? '' } }
}

function invoiceReason(line: Line, match: Extract<Match, { kind: 'items' }>): Say {
  const [first] = match.items
  const invoice = invoiceOf(first!.id)
  if (match.items.length > 1) return { key: 'severalNamed', named: { first: match.items[0]!.amount, second: match.items[1]!.amount } }
  if (match.rest?.why === 'discount' && invoice) {
    const discount = customerOf(invoice.customer)?.discount
    return { key: 'discount', named: { less: sum(match.rest.postings.map(({ amount }) => amount)), percent: discount?.percent ?? 0, date: addDays(invoice.date, discount?.days ?? 0) } }
  }
  const written = /(?<!\d)(\d{4})(?!\d)/g
  const wrong = [...line.text.matchAll(written)].map(([, digits]) => digits!).find((digits) => digits !== '2026' && isSwapped(digits, short(first!.id)))
  if (wrong !== undefined) return { key: 'swapped', named: { number: first!.id, written: wrong } }
  return { key: line.how === 'amount' ? 'invoiceAmount' : 'invoiceNumber', named: { number: first!.id } }
}

/** 0129 for 0192: two neighbours changed places. */
export function isSwapped(written: string, meant: string): boolean {
  if (written.length !== meant.length || written === meant) return false
  const at = [...written].findIndex((digit, index) => digit !== meant[index])
  return written[at] === meant[at + 1] && written[at + 1] === meant[at] && written.slice(at + 2) === meant.slice(at + 2)
}
