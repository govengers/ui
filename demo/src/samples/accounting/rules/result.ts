// Profit and loss: groups, accounts, months, and the sentence over it. Revenue positive, costs negative.
import { accounts } from '../seed'
import { addMonths, monthOf, sum } from './money'
import type { Entry } from './types'

export const resultGroups = ['Revenue', 'Materials', 'Staff', 'Premises', 'Van and travel', 'Selling', 'Office', 'Depreciation', 'Interest and taxes'] as const
const resultAccounts = accounts.filter(({ group }) => (resultGroups as readonly string[]).includes(group))

/** Per account of the result and month, as it counts for the result. */
export type Results = ReadonlyMap<string, ReadonlyMap<string, number>>

export function results(entries: readonly Entry[]): Results {
  const all = new Map<string, Map<string, number>>(resultAccounts.map(({ no }) => [no, new Map<string, number>()]))
  for (const entry of entries) for (const { no, amount } of entry.postings) {
    const months = all.get(no)
    if (months) months.set(monthOf(entry.date), (months.get(monthOf(entry.date)) ?? 0) - amount)
  }
  return all
}

const of = (all: Results, no: string, month: string): number => all.get(no)?.get(month) ?? 0
export const resultOf = (all: Results, month: string): number => sum(resultAccounts.map(({ no }) => of(all, no, month)))
export const monthsOf = (year: string, until: string): string[] => Array.from({ length: 12 }, (_, index) => addMonths(`${year}-01`, index)).filter((month) => month <= until)

export interface ResultRow { key: string; name: string; months: number[]; total: number; average: number; accounts: ResultRow[] }

/** The table: a row per group with its accounts, for `shown` months; the total over `over`, the average over the months of it that have ended. Accounts nothing was booked on are left out. */
export function resultTable(all: Results, shown: readonly string[], over: readonly string[], ended: readonly string[] = over): { groups: ResultRow[]; result: ResultRow } {
  const row = (key: string, name: string, nos: readonly string[], inner: ResultRow[] = []): ResultRow => {
    const totalOf = (months: readonly string[]): number => sum(months.map((month) => sum(nos.map((no) => of(all, no, month)))))
    return { key, name, months: shown.map((month) => sum(nos.map((no) => of(all, no, month)))), total: totalOf(over), average: ended.length === 0 ? 0 : Math.round(totalOf(ended) / ended.length), accounts: inner }
  }
  const groups = resultGroups.map((group) => {
    const mine = resultAccounts.filter((account) => account.group === group && over.some((month) => of(all, account.no, month) !== 0))
    return row(group, group, mine.map(({ no }) => no), mine.map(({ no, name }) => row(no, name, [no])))
  }).filter((group) => group.accounts.length > 0)
  return { groups, result: row('result', 'Result', resultAccounts.map(({ no }) => no)) }
}

/** What the sentence over the table says: the result, the change, and the account that moved most in the same direction. A loss that got smaller also names what moved most against it: that is what it is a loss for. */
export function resultChange(all: Results, month: string): { result: number; change: number; drivers: { no: string; change: number }[] } {
  const before = addMonths(month, -1)
  const result = resultOf(all, month)
  const change = result - resultOf(all, before)
  const moves = resultAccounts.map(({ no }) => ({ no, change: of(all, no, month) - of(all, no, before) })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
  const most = (way: number) => moves.filter((move) => Math.sign(move.change) === way).slice(0, 1)
  return { result, change, drivers: change === 0 ? [] : [...most(Math.sign(change)), ...(result < 0 && change > 0 ? most(-1) : [])] }
}
