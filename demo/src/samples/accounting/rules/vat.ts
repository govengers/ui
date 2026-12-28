// The advance VAT return, form USt 1 A 2026: which account feeds which field, what the form rounds,
// and what stands behind a line. Bases are whole euros, as the form wants them; taxes are to the cent.
import { accounts } from '../seed'
import { addDays, addMonths, monthOf, percentOf, sum, wholeEuros } from './money'
import { byDate } from './ledger'
import type { Entry } from './types'

export type Figures = Readonly<Record<string, number>>

export interface FormLine {
  /** The line's number on the form, and of its field or fields. */
  line: string
  fields: readonly string[]
  section: 'A' | 'B' | 'C' | 'D' | 'F'
  /** Key below `accounting.vat.lines`. */
  name: string
  /** The figure for the base and for the tax, as keys of the figures. */
  base?: string
  tax?: string
  /** The accounts that make the base, and those that make the tax. */
  baseAccounts: readonly string[]
  taxAccounts: readonly string[]
}

export const formLines: readonly FormLine[] = [
  { line: '13', fields: ['81'], section: 'A', name: 'sales19', base: '81', tax: '81t', baseAccounts: ['8400', '8736'], taxAccounts: ['1776'] },
  { line: '14', fields: ['86'], section: 'A', name: 'sales7', base: '86', tax: '86t', baseAccounts: ['8300', '8731'], taxAccounts: ['1771'] },
  { line: '19', fields: ['41'], section: 'B', name: 'euDeliveries', base: '41', baseAccounts: ['8125'], taxAccounts: [] },
  { line: '25', fields: ['89'], section: 'C', name: 'euPurchases', base: '89', tax: '89t', baseAccounts: ['3425'], taxAccounts: ['1774'] },
  { line: '30', fields: ['46', '47'], section: 'D', name: 'euServices', base: '46', tax: '47', baseAccounts: ['4806'], taxAccounts: ['1787'] },
  { line: '38', fields: ['66'], section: 'F', name: 'inputTax', tax: '66', baseAccounts: accounts.filter(({ tax }) => tax === 'V19' || tax === 'V7').map(({ no }) => no), taxAccounts: ['1576', '1571'] },
  { line: '39', fields: ['61'], section: 'F', name: 'inputEu', tax: '61', baseAccounts: ['3425'], taxAccounts: ['1574'] },
  { line: '41', fields: ['67'], section: 'F', name: 'inputReverse', tax: '67', baseAccounts: ['4806'], taxAccounts: ['1577'] },
]

const taxAccounts = ['1771', '1774', '1776', '1787', '1571', '1574', '1576', '1577']

/** The month an entry counts for: its date's, or the filed month it corrects. */
export const taxMonthOf = (entry: Pick<Entry, 'date' | 'taxMonth'>): string => entry.taxMonth ?? monthOf(entry.date)

/**
 * The fields of the form for one month: `81` is a base, `81t` the tax on it, `37` all output tax,
 * `83` what is to be paid (negative: what comes back), `ledger` the same sum from the tax accounts.
 */
export function vatFigures(entries: readonly Entry[], month: string): Figures {
  const mine = entries.filter((entry) => taxMonthOf(entry) === month)
  const at = (no: string): number => sum(mine.flatMap((entry) => entry.postings.filter((posting) => posting.no === no).map((posting) => posting.amount)))
  // The months of the previous software hold no tax accounts: there the tax follows from the net totals.
  const imported = mine.some((entry) => entry.total && entry.source === 'import' && entry.postings.some(({ no }) => no === '8400'))
  const input = (tax: 'V19' | 'V7', rate: number): number => sum(accounts.filter((account) => account.tax === tax).map(({ no }) => percentOf(at(no), rate)))

  const base = { 81: wholeEuros(-(at('8400') + at('8736'))), 86: wholeEuros(-(at('8300') + at('8731'))), 41: wholeEuros(-at('8125')), 89: wholeEuros(at('3425')), 46: wholeEuros(at('4806')) }
  const output = { '81t': percentOf(base[81], 19), '86t': percentOf(base[86], 7), '89t': percentOf(base[89], 19), 47: percentOf(at('4806'), 19) }
  const claimed = imported
    ? { 66: input('V19', 19) + input('V7', 7), 61: percentOf(at('3425'), 19), 67: percentOf(at('4806'), 19) }
    : { 66: at('1576') + at('1571'), 61: at('1574'), 67: at('1577') }
  const all = sum(Object.values(output))
  const due = all - sum(Object.values(claimed))
  return { ...base, ...output, ...claimed, 37: all, 83: due, ledger: imported ? due : -sum(taxAccounts.map(at)) }
}

export interface FormRow { entry: Entry; base: number; tax: number }

/** What stands behind a line of the form: every entry that feeds it. Their taxes add up to the line, to the rounding of its base. */
export function entriesBehind(entries: readonly Entry[], month: string, line: FormLine): FormRow[] {
  const isSale = line.section === 'A' || line.section === 'B'
  const owed = line.section !== 'F' && !isSale
  return entries.filter((entry) => taxMonthOf(entry) === month).sort(byDate).flatMap((entry) => {
    const of = (nos: readonly string[]): number => sum(entry.postings.filter(({ no }) => nos.includes(no)).map(({ amount }) => amount))
    const tax = of(line.taxAccounts)
    const base = of(line.baseAccounts)
    // Input tax: only what claims some. All others: whatever touches the base.
    if (line.section === 'F' ? tax === 0 : base === 0 && tax === 0) return []
    return [{ entry, base: isSale ? 0 - base : base, tax: isSale || owed ? 0 - tax : tax }]
  })
}

/** Due on the tenth of the next month, or on the Monday after a weekend. */
export function vatDueOf(month: string): string {
  const tenth = `${addMonths(month, 1)}-10`
  const day = new Date(tenth).getUTCDay()
  return day === 6 ? addDays(tenth, 2) : day === 0 ? addDays(tenth, 1) : tenth
}
