// The advance VAT return, form USt 1 A 2026: which account feeds which field, what the form rounds,
// and what stands behind a line. Bases are whole euros, as the form wants them; taxes are to the cent.
import { accounts } from '../seed'
import { addDays, addMonths, monthOf, percentOf, sum, wholeEuros } from './money'
import { byDate, isOfTax } from './ledger'
import type { Entry, Posting, Tax } from './types'

export type Figures = Readonly<Record<string, number>>

export interface FormLine {
  /** The line's number on the form, and of its field or fields. */
  line: string
  fields: readonly string[]
  section: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'
  /** Key below `accounting.vat.lines`. */
  name: string
  /** The figure for the base and for the tax, as keys of the figures. */
  base?: string
  tax?: string
  /** The tax codes whose net amounts make the base, and the accounts that hold the tax. */
  codes: readonly Tax[]
  taxAccounts: readonly string[]
}

export const formLines: readonly FormLine[] = [
  { line: '13', fields: ['81'], section: 'A', name: 'sales19', base: '81', tax: '81t', codes: ['U19'], taxAccounts: ['1776'] },
  { line: '14', fields: ['86'], section: 'A', name: 'sales7', base: '86', tax: '86t', codes: ['U7'], taxAccounts: ['1771'] },
  { line: '19', fields: ['41'], section: 'B', name: 'euDeliveries', base: '41', codes: ['IGL'], taxAccounts: [] },
  { line: '25', fields: ['89'], section: 'C', name: 'euPurchases', base: '89', tax: '89t', codes: ['IGE'], taxAccounts: ['1774'] },
  { line: '30', fields: ['46', '47'], section: 'D', name: 'euServices', base: '46', tax: '47', codes: ['RC'], taxAccounts: ['1787'] },
  { line: '38', fields: ['66'], section: 'F', name: 'inputTax', tax: '66', codes: ['V19', 'V7'], taxAccounts: ['1576', '1571'] },
  { line: '39', fields: ['61'], section: 'F', name: 'inputEu', tax: '61', codes: ['IGE'], taxAccounts: ['1574'] },
  { line: '41', fields: ['67'], section: 'F', name: 'inputReverse', tax: '67', codes: ['RC'], taxAccounts: ['1577'] },
]

/** The lines a print shop has nothing to write in, numbers and fields as the form of 2026 prints them. `base` and `tax` say which column they stand in. */
const otherLines: readonly FormLine[] = ([
  ['15', 'A', 'sales0', '87'], ['16', 'A', 'salesOther', '35', '36'], ['17', 'A', 'farmEu', '77'], ['18', 'A', 'farm', '76', '80'],
  ['20', 'B', 'vehicles', '44'], ['21', 'B', 'vehiclesPrivate', '49'], ['22', 'B', 'exports', '43'], ['23', 'B', 'exempt', '48'],
  ['24', 'C', 'euFree', '91'], ['26', 'C', 'euPurchases7', '93'], ['27', 'C', 'euPurchases0', '90'], ['28', 'C', 'euPurchasesOther', '95', '98'], ['29', 'C', 'euVehicles', '94', '96'],
  ['31', 'D', 'property', '73', '74'], ['32', 'D', 'reverseOther', '84', '85'],
  ['33', 'E', 'triangular', '42'], ['34', 'E', 'reverseSales', '60'], ['35', 'E', 'servicesEu', '21'], ['36', 'E', 'notTaxable', '45'],
  ['40', 'F', 'importVat', '', '62'], ['42', 'F', 'averageRates', '', '63'], ['43', 'F', 'inputVehicles', '', '59'], ['44', 'F', 'inputAdjusted', '', '64'],
  ['46', 'G', 'schemeChange', '', '65'], ['47', 'G', 'wronglyShown', '', '69'], ['49', 'H', 'specialPrepayment', '', '39'],
] as [string, FormLine['section'], string, string, string?][]).map(([line, section, name, base, tax]) => ({
  line, section, name, fields: [base, tax].filter((field): field is string => !!field), ...(base ? { base } : {}), ...(tax ? { tax } : {}), codes: [], taxAccounts: [],
}))

/** Every line of the form that takes an amount, in its order. 37 is the sum over the input tax, 50 what is paid: both follow from these. */
export const wholeForm: readonly FormLine[] = [...formLines, ...otherLines].sort((a, b) => Number(a.line) - Number(b.line))
/** The number printed in the column of the base and in that of the tax. The tax on a base has none of its own where the rate is fixed. */
export const boxesOf = ({ fields, base }: FormLine): { base?: string | undefined; tax?: string | undefined } => (base ? { base: fields[0], tax: fields[1] } : { tax: fields[0] })
export const isBlank = (line: FormLine, figures: Figures): boolean => [line.base, line.tax].every((key) => key === undefined || (figures[key] ?? 0) === 0)

/** The tax code an amount was booked with. The totals of the previous software and what an invoice posts have none: there the account says it. */
export const codeOf = ({ no, taxed }: Posting): Tax => taxed?.tax ?? accounts.find((account) => account.no === no)?.tax ?? 'none'

/** The month an entry counts for: its date's, or the filed month it corrects. */
export const taxMonthOf = (entry: Pick<Entry, 'date' | 'taxMonth'>): string => entry.taxMonth ?? monthOf(entry.date)

/**
 * The fields of the form for one month: `81` is a base, `81t` the tax on it, `37` all output tax,
 * `83` what is to be paid (negative: what comes back), `ledger` the same sum from the tax accounts.
 */
export function vatFigures(entries: readonly Entry[], month: string): Figures {
  const mine = entries.filter((entry) => taxMonthOf(entry) === month)
  const postings = mine.flatMap((entry) => entry.postings)
  const at = (no: string): number => sum(postings.filter((posting) => posting.no === no).map(({ amount }) => amount))
  const under = (code: Tax): number => sum(postings.filter((posting) => codeOf(posting) === code).map(({ amount }) => amount))
  // The months of the previous software hold no tax accounts: there the tax follows from the net totals.
  const imported = mine.some((entry) => entry.total && entry.source === 'import' && entry.postings.some(({ no }) => no === '8400'))
  const input = (tax: 'V19' | 'V7', rate: number): number => sum(accounts.filter((account) => account.tax === tax).map(({ no }) => percentOf(at(no), rate)))

  const base = { 81: wholeEuros(-under('U19')), 86: wholeEuros(-under('U7')), 41: wholeEuros(-under('IGL')), 89: wholeEuros(under('IGE')), 46: wholeEuros(under('RC')) }
  const output = { '81t': percentOf(base[81], 19), '86t': percentOf(base[86], 7), '89t': percentOf(base[89], 19), 47: percentOf(under('RC'), 19) }
  const claimed = imported
    ? { 66: input('V19', 19) + input('V7', 7), 61: percentOf(under('IGE'), 19), 67: percentOf(under('RC'), 19) }
    : { 66: at('1576') + at('1571'), 61: at('1574'), 67: at('1577') }
  const all = sum(Object.values(output))
  const due = all - sum(Object.values(claimed))
  return { ...base, ...output, ...claimed, 37: all, 83: due, ledger: imported ? due : -sum(mine.flatMap((entry) => entry.postings.filter(({ no }) => isOfTax(no)).map(({ amount }) => amount))) }
}

export interface FormRow { entry: Entry; base: number; tax: number }

/** What stands behind a line of the form: every entry that feeds it. Their taxes add up to the line, to the rounding of its base. */
export function entriesBehind(entries: readonly Entry[], month: string, line: FormLine): FormRow[] {
  const isSale = line.section === 'A' || line.section === 'B'
  const owed = line.section !== 'F' && !isSale
  return entries.filter((entry) => taxMonthOf(entry) === month).sort(byDate).flatMap((entry) => {
    const of = (nos: readonly string[]): number => sum(entry.postings.filter(({ no }) => nos.includes(no)).map(({ amount }) => amount))
    const tax = of(line.taxAccounts)
    const base = sum(entry.postings.filter((posting) => line.codes.includes(codeOf(posting))).map(({ amount }) => amount))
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
