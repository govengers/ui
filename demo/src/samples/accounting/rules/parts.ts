// An entry the way a person corrects it: what was paid stands, and against it stand parts, each a gross
// amount on an account with a tax code. Net amounts and tax postings follow from that.
import { accounts } from '../seed'
import { isOfTax } from './ledger'
import { percentOf, sum } from './money'
import { postMatch, rateOf } from './posting'
import type { Posting, Tax } from './types'

export interface Part { no: string; tax: Tax; /** Gross, debit positive. */ amount: number }

/** Money, claims and debts: what a correction leaves alone. */
const isKept = (no: string): boolean => ['1000', '1200', '1400'].includes(no) || accounts.some((account) => account.no === no && account.group === 'Liabilities')
/** The account the tax of a code stands on; the codes with tax on both sides have two that cancel out. */
const taxAccount: Partial<Record<Tax, string>> = { V19: '1576', V7: '1571', U19: '1776', U7: '1771', IGE: '1574', RC: '1577' }

/** What stays, and what stands against it as parts. */
export function partsOf(postings: readonly Posting[]): { kept: Posting[]; parts: Part[] } {
  const kept = postings.filter(({ no }) => isKept(no))
  const taxed = new Map(postings.filter(({ no }) => isOfTax(no)).map(({ no, amount }) => [no, amount]))
  const inside = postings.filter(({ no }) => !isKept(no) && !isOfTax(no))
  const parts = inside.map(({ no, amount, taxed: own }): Part => {
    if (own) return { no, amount: amount + own.amount, tax: own.tax }
    // An entry of the previous software says no codes: the account has a usual one, and its tax is there or not.
    const usual = accounts.find((account) => account.no === no)?.tax ?? 'none'
    return { no, amount, tax: taxed.has(taxAccount[usual] ?? '') ? usual : 'none' }
  })
  const guessed = parts.filter((_, index) => inside[index]!.taxed === undefined)
  for (const tax of new Set(guessed.map((part) => part.tax))) {
    if (tax === 'none' || tax === 'IGE' || tax === 'RC') continue
    // The tax is on the document as one amount: the last part takes what rounding leaves.
    const mine = guessed.filter((part) => part.tax === tax)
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
  const nets = new Map<Part, Posting>()
  const taxes: Posting[] = []
  for (const tax of new Set(parts.map((part) => part.tax))) {
    const mine = parts.filter((part) => part.tax === tax)
    const post = (no: string, amount: number): Posting[] => postMatch({ kind: 'account', no, text: '', tax }, { amount: 0 - amount })
    const [whole, ...onTax] = post('', sum(mine.map(({ amount }) => amount)))
    for (const part of mine) nets.set(part, post(part.no, part.amount)[0]!)
    // On the paper the tax of a rate is one amount, and splitting it changes nothing about it: the largest part takes the cent that rounding each of them leaves.
    const largest = mine.reduce((most, part) => (Math.abs(part.amount) > Math.abs(most.amount) ? part : most))
    const { amount, taxed, ...net } = nets.get(largest)!
    const cents = whole!.amount - sum(mine.map((part) => nets.get(part)!.amount))
    nets.set(largest, { ...net, amount: amount + cents, ...(taxed && { taxed: { ...taxed, amount: taxed.amount - cents } }) })
    taxes.push(...onTax.filter((posting) => posting.amount !== 0))
  }
  return [...parts.map((part) => nets.get(part)!), ...taxes, ...kept]
}
