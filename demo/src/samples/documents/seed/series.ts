// What comes every month or every year: invoices, bank statements, annual accounts, temperature logs,
// inspections. An amount is never written here, it is read from the page.
import { sites } from '../model/folders'
import { field } from '../model/fields'
import { at, lastDay, monthName, plusDays } from '../model/time'
import type { Cents, Day } from '../model/types'
import { between } from '../papers/chance'
import { drawnUp } from '../papers/bank'
import { sheetsOf } from '../papers'
import { energyAmount, lineTotals, totals } from '../papers/print'
import { serviceDay } from '../papers/refrigeration'
import { inspectionTitle, nextInspection, receivers } from '../papers/sites'
import { energyDay, leaseDay } from '../papers/suppliers'
import { back, ok, step, type Given, type GivenRoute } from './make'

const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => from + index)
const key = (year: number, month: number): string => `${year}-${String(month).padStart(2, '0')}`

/** Gross, as it stands on the first page. */
export function grossOf(paper: string): Cents {
  const [sheet] = sheetsOf(paper)
  if (sheet?.kind === 'invoice') return lineTotals(sheet.lines).gross
  if (sheet?.kind === 'energy') return totals(sheet.meters.reduce((sum, meter) => sum + energyAmount(meter, sheet.rate), 0)).gross
  throw new Error(`${paper} is no invoice`)
}
export const numberOf = (paper: string): string => {
  const [sheet] = sheetsOf(paper)
  return sheet !== undefined && 'number' in sheet ? sheet.number : ''
}

export const managementFrom: Cents = 1_000_000
/** Accounting checks, then administration; from 10,000 EUR also the management. */
export function usualRoute(paper: string, date: Day, amount: Cents): GivenRoute {
  const later = (days: number, least: number, most: number, who: string): string => `${workday(plusDays(date, days))} ${String(between(`${paper}${who}hour`, least, most)).padStart(2, '0')}:${String(between(`${paper}${who}`, 0, 59)).padStart(2, '0')}`
  return {
    askedBy: 'jonas', at: later(4, 8, 9, 'asked'), due: plusDays(date, 14),
    steps: [step('jonas', ok('jonas', later(4, 10, 11, 'jonas'))), step('ines', ok('ines', later(4, 13, 16, 'ines'))), ...(amount >= managementFrom ? [step('marta', ok('marta', later(5, 9, 17, 'marta')))] : [])],
  }
}
/** The day itself, or the Monday after a weekend. */
function workday(date: Day): Day {
  const weekday = new Date(`${date}T12:00`).getDay()
  return plusDays(date, weekday === 6 ? 2 : weekday === 0 ? 1 : 0)
}

function invoice(paper: string, title: string, partner: string, date: Day, folderYear: number, tags: string[], payIn: number, more: Partial<Given> = {}): Given {
  const amount = grossOf(paper)
  return {
    paper, title, partner, date, amount, type: 'invoice', folder: `invoices-${folderYear}`, tags, owner: 'jonas', route: usualRoute(paper, date, amount),
    fields: [field('supplier', partner, 'from'), field('amount', amount, 'total'), field('number', numberOf(paper), 'title'), field('payBy', plusDays(date, payIn), 'pay-by')], ...more,
  }
}

/** 316 with the three of January 2027 that are in seed/desk.ts and seed/contracts.ts. */
export function monthlyInvoices(): Given[] {
  return span(2018, 2026).flatMap((year) => span(1, 12).flatMap((month): Given[] => {
    const period = `${monthName(month)} ${year}`
    return [
      invoice(`service:${key(year, month)}`, `Service ${period}`, 'harkemper', serviceDay(year, month), year, ['Refrigeration'], 14),
      ...(year >= 2019 ? [invoice(`forklift:${key(year, month)}`, `Forklift lease ${period}`, 'quandel', leaseDay(year, month), year, ['Forklifts'], 25)] : []),
      // The bill for December 2026 still lies on the desk.
      ...(year === 2026 && month === 12 ? [] : [invoice(`energy:${key(year, month)}`, `Electricity ${period}`, 'cityworks', energyDay(year, month), year, ['Energy'], 21, year === 2026 && month === 11 ? sentBack : {})]),
    ]
  }))
}
const sentBack: Partial<Given> = {
  state: 'sentBack', arrivedAt: at('2027-01-06 10:12'),
  route: { askedBy: 'jonas', at: '2027-01-07 09:05', due: '2027-01-21', message: 'Higher than October, the price of the month.', since: '2027-01-11 11:26', steps: [step('jonas', ok('jonas', '2027-01-07 09:05')), step('ines', back('ines', '2027-01-11 11:26', 'Meter reading Brückenfeld is missing, the bill only has an estimate. Please ask City Works for the real one.')), step('marta')] },
}

export const bankStatements = (): Given[] => span(2018, 2026).flatMap((year) => span(1, 12).map((month): Given => ({
  paper: `statement:${key(year, month)}`, title: `Bank statement ${monthName(month)} ${year}`, type: 'bankStatement', folder: 'bank', partner: 'deichbank', date: lastDay(year, month), owner: 'jonas',
})))
export const accounts = (): Given[] => span(2015, 2025).map((year): Given => ({
  paper: `accounts:${year}`, title: `Annual accounts ${year}`, type: 'annualAccounts', folder: 'accounts', partner: 'hartig', date: drawnUp(year), owner: 'marta', fields: [field('year', year, 'title-1')], tags: year === 2025 ? ['Audit 2026'] : [], paperCopy: `binder A, tab ${year - 2014}`,
}))
export const temperatureLogs = (): Given[] => span(2024, 2026).flatMap((year) => span(1, 12).flatMap((month) => sites.map(({ id, name }): Given => ({
  paper: `log:${id}-${key(year, month)}`, title: `Temperature log ${name}, ${monthName(month)} ${year}`, type: 'temperatureLog', folder: id, date: lastDay(year, month), owner: id === 'ostertor' ? 'leyla' : 'henrik', source: 'created',
}))))

/** Four at each site: every receiver every second year, the first ones older. */
const inspected: [receiver: keyof typeof receivers, day: Day][] = [
  ['A1', '2024-03-12'], ['A1', '2026-03-10'], ['B2', '2025-01-10'], ['S1', '2025-09-02'],
  ['C1', '2023-05-23'], ['C1', '2025-05-20'], ['S2', '2023-05-23'], ['S2', '2025-05-20'],
  ['D1', '2023-11-07'], ['D1', '2025-11-04'], ['S3', '2023-11-07'], ['S3', '2025-11-04'],
]
export const inspections = (): Given[] => inspected.map(([receiver, day]): Given => ({
  paper: `inspection:${receiver}:${day}`, title: inspectionTitle(receiver, day), type: 'inspection', folder: receivers[receiver]!.site, partner: 'eckwardt', date: day, source: 'scan', owner: 'henrik', tags: ['Ammonia'],
  fields: [field('object', receivers[receiver]!.name, 'object'), field('inspected', day, 'inspected'), field('nextInspection', nextInspection(day), 'next')], paperCopy: `binder ${day.slice(2, 4)}-02, sheet ${between(day + receiver, 4, 60)}`,
}))
