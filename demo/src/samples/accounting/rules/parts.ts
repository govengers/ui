// An entry the way a person corrects it: what was paid stands, and against it stand parts, each a gross
// amount on an account with a tax code. Net amounts and tax postings follow from that.
import { accounts } from '../seed'
import { percentOf, sum } from './money'
import { postMatch, rateOf } from './posting'
import type { Posting, Tax } from './types'

export interface Part { no: string; tax: Tax; /** Gross, debit positive. */ amount: number }

/** Money, claims and debts: what a correction leaves alone. */
const isKept = (no: string): boolean => ['1000', '1200', '1400'].includes(no) || accounts.some((account) => account.no === no && account.group === 'Liabilities')
/** The account the tax of a code stands on; the codes with tax on both sides have two that cancel out. */
const taxAccount: Partial<Record<Tax, string>> = { V19: '1576', V7: '1571', U19: '1776', U7: '1771', IGE: '1574', RC: '1577' }
const vatAccounts = ['1571', '1574', '1576', '1577', '1771', '1774', '1776', '1787']

/** What stays, and what stands against it as parts. */
export function partsOf(postings: readonly Posting[]): { kept: Posting[]; parts: Part[] } {
  const kept = postings.filter(({ no }) => isKept(no))
  const taxed = new Map(postings.filter(({ no }) => vatAccounts.includes(no)).map(({ no, amount }) => [no, amount]))
  const parts = postings.filter(({ no }) => !isKept(no) && !vatAccounts.includes(no)).map(({ no, amount }): Part => {
    const usual = accounts.find((account) => account.no === no)?.tax ?? 'none'
    return { no, amount, tax: taxed.has(taxAccount[usual] ?? '') ? usual : 'none' }
  })
  for (const tax of new Set(parts.map((part) => part.tax))) {
    if (tax === 'none' || tax === 'IGE' || tax === 'RC') continue
    // The tax is on the document as one amount: the last part takes what rounding leaves.
    const mine = parts.filter((part) => part.tax === tax)
    let left = taxed.get(taxAccount[tax]!) ?? 0
    mine.forEach((part, index) => {
      const vat = index === mine.length - 1 ? left : percentOf(part.amount, rateOf(tax))
      left -= vat
      part.amount += vat
    })
  }
  return { kept, parts }
}

/** What the parts have to add up to. */
export const owedTo = (kept: readonly Posting[]): number => 0 - sum(kept.map(({ amount }) => amount))

/** Back to postings: each part net on its account, one line per tax account. */
export function postParts(kept: readonly Posting[], parts: readonly Part[]): Posting[] {
  const all = parts.flatMap(({ no, tax, amount }) => postMatch({ kind: 'account', no, text: '', tax }, { amount: 0 - amount }))
  const taxes = new Map<string, number>()
  for (const { no, amount } of all) if (vatAccounts.includes(no)) taxes.set(no, (taxes.get(no) ?? 0) + amount)
  return [...all.filter(({ no }) => !vatAccounts.includes(no)), ...[...taxes].map(([no, amount]) => ({ no, amount })), ...kept]
}
