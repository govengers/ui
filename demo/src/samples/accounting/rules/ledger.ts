// Everything a page shows about accounts is a sum over entries; no balance is stored anywhere.
import { daysOf } from '../../../../../ui/blocks/PeriodPicker/period'
import { sum } from './money'
import type { Entry } from './types'

/** Balance per account over the entries between two days, debit positive. */
export function balances(entries: readonly Entry[], until = '9999', from = ''): Map<string, number> {
  const all = new Map<string, number>()
  for (const entry of entries) {
    if (entry.date > until || entry.date < from) continue
    for (const { no, amount } of entry.postings) all.set(no, (all.get(no) ?? 0) + amount)
  }
  return all
}

export const balanceOf = (entries: readonly Entry[], no: string, until?: string, from?: string): number => balances(entries, until, from).get(no) ?? 0

/** What customers owe and what we owe: these two are sums of open invoices and bills. An amount without one would be on the account, and nobody would owe less. */
export const isOfItems = (no: string): no is '1400' | '1600' => no === '1400' || no === '1600'

/** Input and output tax. They hold what the tax code of an entry brings, so that the return agrees with them: nobody books on them by hand. */
const taxAccounts: ReadonlySet<string> = new Set(['1771', '1774', '1776', '1787', '1571', '1574', '1576', '1577'])
export const isOfTax = (no: string): boolean => taxAccounts.has(no)

/** What is still open per invoice (1400) or bill (1600). An item that is settled, or was never posted, is 0. */
export function openItems(entries: readonly Entry[], no: '1400' | '1600'): Map<string, number> {
  const open = new Map<string, number>()
  for (const { postings } of entries) for (const posting of postings) {
    if (posting.no === no && posting.item !== undefined) open.set(posting.item, (open.get(posting.item) ?? 0) + posting.amount)
  }
  return open
}

/** By date, and within a day in the order they were made. */
export const byDate = (a: Entry, b: Entry): number => a.date.localeCompare(b.date)

export interface SheetRow {
  entry: Entry
  /** The accounts on the other side, the largest first. */
  against: string[]
  debit: number
  credit: number
  balance: number
}

export interface AccountSheet {
  no: string
  /** A month, a quarter or a year. */
  period: string
  opening: number
  rows: SheetRow[]
  debit: number
  credit: number
  closing: number
}

/** One account in one period: what it began with, every posting with the balance after it, the sums. */
export function accountSheet(entries: readonly Entry[], no: string, period: string): AccountSheet {
  const { from, to } = daysOf(period)
  const opening = sum(entries.filter((entry) => entry.date < from).flatMap((entry) => entry.postings.filter((posting) => posting.no === no).map((posting) => posting.amount)))
  let balance = opening
  const rows = entries.filter((entry) => entry.date >= from && entry.date <= to).sort(byDate).flatMap((entry) => {
    const mine = entry.postings.filter((posting) => posting.no === no).map((posting) => posting.amount)
    if (mine.length === 0) return []
    // An entry can stand on both sides of one account: both sums are what was booked, never the difference.
    const [debit, credit] = [sum(mine.map((amount) => Math.max(amount, 0))), sum(mine.map((amount) => Math.max(-amount, 0)))]
    balance += debit - credit
    return [{ entry, against: otherSide(entry, no, debit - credit), debit, credit, balance }]
  })
  return { no, period, opening, rows, debit: sum(rows.map((row) => row.debit)), credit: sum(rows.map((row) => row.credit)), closing: balance }
}

function otherSide(entry: Entry, no: string, amount: number): string[] {
  // A total holds a whole month: nothing in it stands against anything else.
  if (entry.total) return []
  const others = entry.postings.filter((posting) => posting.no !== no && Math.sign(posting.amount) !== Math.sign(amount))
  return [...new Set(others.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).map((posting) => posting.no))]
}

export interface TrialRow { no: string; opening: number; debit: number; credit: number; closing: number }

/** Every account that was ever touched, over one period: opening, debit, credit, closing. Debit and credit agree. */
export function trialBalance(entries: readonly Entry[], period: string): TrialRow[] {
  const { to } = daysOf(period)
  const nos = [...new Set(entries.filter((entry) => entry.date <= to).flatMap((entry) => entry.postings.map((posting) => posting.no)))].sort()
  return nos.map((no) => {
    const { opening, debit, credit, closing } = accountSheet(entries, no, period)
    return { no, opening, debit, credit, closing }
  })
}
/** Those of them that carried something in the period: what a list of accounts shows. */
export const accountsIn = (entries: readonly Entry[], period: string): TrialRow[] => trialBalance(entries, period).filter(({ opening, debit, credit }) => opening !== 0 || debit !== 0 || credit !== 0)
