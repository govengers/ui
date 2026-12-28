// The bank and the tax adviser: monthly statements that follow from each other, and annual accounts
// whose two sides are equal.
import { day, lastDay, monthName } from '../model/time'
import type { Cents } from '../model/types'
import { between } from './chance'
import { energyAmount, lineTotals, totals } from './print'
import { service } from './refrigeration'
import { energy, forkliftLease } from './suppliers'
import type { AccountsSheet, Sheet, StatementSheet } from './types'

type Entries = StatementSheet['entries']
/** What we paid is what the invoices say. */
function paid(year: number, month: number): Entries {
  const [serviceSheet] = service(year, month)
  const [leaseSheet] = forkliftLease(year, month)
  const before = month === 1 ? [year - 1, 12] as const : [year, month - 1] as const
  const [bill] = before[0] < 2018 ? [] : energy(...before)
  const entry = (date: number, text: string, amount: Cents) => ({ id: '', day: day(year, month, date), text, amount: -amount })
  return [
    entry(2, 'Tessmer Property KG, rent Ostertor', totals(year < 2022 ? 1720000 : 1765000).gross),
    entry(2, 'Grotjahn Estate, rent Brückenfeld', totals(987000).gross),
    ...(year >= 2019 && leaseSheet?.kind === 'invoice' ? [entry(28, `Quandel Flurförderzeuge, ${leaseSheet.number}`, lineTotals(leaseSheet.lines).gross)] : []),
    ...(bill?.kind === 'energy' ? [entry(20, `City Works Brückenfeld, ${bill.number}`, totals(bill.meters.reduce((sum, meter) => sum + energyAmount(meter, bill.rate), 0)).gross)] : []),
    ...(serviceSheet?.kind === 'invoice' ? [entry(27, `Harkemper Kältetechnik, ${serviceSheet.number}`, lineTotals(serviceSheet.lines).gross)] : []),
    entry(28, `Wages ${monthName(month)}`, 9_400_000 + (year - 2018) * 310_000 + between(`wages${year}${month}`, -90_000, 90_000)),
  ]
}
function received(year: number, month: number, needed: Cents): Entries {
  const from = [['Aldenkamp Fish', 34], ['Brunnhuber Eiskrem GmbH', 27], ['Rindorf Meat', 17], ['Ruhnau Pharma Logistics', 13], ['Stellwagen Catering', 9]] as const
  return from.map(([name, percent], index) => ({ id: '', day: day(year, month, 6 + index * 3), text: `${name}, storage ${monthName(month)}`, amount: Math.round((needed * percent) / 100) + between(`${name}${year}${month}`, -88_000, 121_000) }))
}
const statements = new Map<string, StatementSheet>()
export function statement(year: number, month: number): Sheet[] {
  const key = `${year}-${month}`
  const found = statements.get(key)
  if (found !== undefined) return [found]
  const previous = year === 2018 && month === 1 ? undefined : (statement(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1)[0] as StatementSheet)
  const out = paid(year, month)
  const entries = [...out, ...received(year, month, -out.reduce((sum, { amount }) => sum + amount, 0))].sort((left, right) => left.day.localeCompare(right.day)).map((entry, index) => ({ ...entry, id: `entry-${index + 1}` }))
  const sheet: StatementSheet = { kind: 'statement', from: 'deichbank', number: `${month}/${year}`, date: lastDay(year, month), opening: previous === undefined ? 14_270_518 : previous.entries.reduce((sum, { amount }) => sum + amount, previous.opening), entries }
  statements.set(key, sheet)
  return [sheet]
}

const grow = (name: string, year: number, start: number, percent: number): Cents => Math.round(start * (1 + percent / 100) ** (year - 2014)) * 100 + between(`${name}${year}`, 0, 9_999)
/** The figures of one year; equity is what is left, so both sides are equal by construction. */
function figures(year: number) {
  const assets = { land: grow('land', year, 3_912_400, -2.6), plant: grow('plant', year, 1_284_900, 1.9), vehicles: grow('vehicles', year, 148_300, -1.2), receivables: grow('receivables', year, 326_700, 4.1), cash: grow('cash', year, 142_700, 5.2) }
  const debts = { provisions: grow('provisions', year, 118_200, 3.3), loans: grow('loans', year, 3_086_000, -4.8), payables: grow('payables', year, 204_800, 3.9) }
  const all = Object.values(assets).reduce((sum, value) => sum + value, 0)
  const result = { revenue: grow('revenue', year, 2_118_000, 3.1), energy: -grow('energy', year, 268_000, 4.6), staff: -grow('staff', year, 1_088_000, 3.2), depreciation: -grow('depreciation', year, 262_500, 0.8), other: -grow('other', year, 368_300, 3.4), interest: -grow('interest', year, 101_900, -4.1) }
  return { assets, debts, equity: all - Object.values(debts).reduce((sum, value) => sum + value, 0), result }
}
export const drawnUp = (year: number) => day(year + 1, 6, year === 2015 ? 14 : 4 + between(`drawn${year}`, 0, 21))
export function annualAccounts(year: number): Sheet[] {
  const [now, before] = [figures(year), figures(year - 1)]
  const row = (id: string, label: string, value: Cents, old: Cents) => ({ id, label, value, before: old })
  const sheet = (page: 1 | 2, title: string, groups: AccountsSheet['groups'], note: string): AccountsSheet => ({ kind: 'accounts', from: 'hartig', year, page, title, groups, note: { id: `note-${page}`, text: note } })
  return [
    sheet(1, `Balance sheet on 31 December ${year}`, [
      { name: 'Assets', sum: 'Total assets', rows: [row('land', 'Land and buildings', now.assets.land, before.assets.land), row('plant', 'Refrigeration plant and racks', now.assets.plant, before.assets.plant), row('vehicles', 'Vehicles and forklifts', now.assets.vehicles, before.assets.vehicles), row('receivables', 'Receivables from customers', now.assets.receivables, before.assets.receivables), row('cash', 'Cash at bank', now.assets.cash, before.assets.cash)] },
      { name: 'Equity and liabilities', sum: 'Total equity and liabilities', rows: [row('equity', 'Equity', now.equity, before.equity), row('provisions', 'Provisions', now.debts.provisions, before.debts.provisions), row('loans', 'Loans from banks', now.debts.loans, before.debts.loans), row('payables', 'Payables to suppliers', now.debts.payables, before.debts.payables)] },
    ], 'Drawn up from the books of the company and the documents shown to me. The stock of the customers is not part of the assets.'),
    { ...sheet(2, `Profit and loss, 1 January to 31 December ${year}`, [
      { name: 'Income and expenses', sum: 'Result before tax', rows: [row('revenue', 'Revenue from storage and handling', now.result.revenue, before.result.revenue), row('energy', 'Energy', now.result.energy, before.result.energy), row('staff', 'Staff', now.result.staff, before.result.staff), row('depreciation', 'Depreciation', now.result.depreciation, before.result.depreciation), row('other', 'Rent, repair, insurance, other', now.result.other, before.result.other), row('interest', 'Interest', now.result.interest, before.result.interest)] },
    ], 'Approved by the shareholders. The result is carried forward.'), signed: { place: `Nordhafen, ${String(Number(drawnUp(year).slice(8)))} June ${year + 1}`, name: 'Dr. Pauline Hartig', role: 'Tax adviser' } },
  ]
}
