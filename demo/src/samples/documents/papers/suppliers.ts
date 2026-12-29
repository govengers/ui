// The other suppliers: Quandel's monthly lease, the energy bill with its meters, the electrician and
// the inspector. Meter readings go on from month to month, over nine years.
import { day, lastDay, monthName, plusDays } from '../model/time'
import { sites } from '../model/folders'
import type { Day } from '../model/types'
import { between } from './chance'
import { printDay } from './print'
import type { Sheet } from './types'

const two = (value: number): string => String(value).padStart(2, '0')

/** The third of the month; a Monday when that is a weekend. */
export function leaseDay(year: number, month: number): Day {
  const weekday = new Date(year, month - 1, 3).getDay()
  return day(year, month, 3 + (weekday === 6 ? 2 : weekday === 0 ? 1 : 0))
}
export const leaseNet = 78600
export function forkliftLease(year: number, month: number): Sheet[] {
  const date = leaseDay(year, month)
  return [{
    kind: 'invoice', from: 'quandel', title: 'Invoice', number: `Q-${String(year).slice(2)}${two(month)}-0077`, date,
    facts: [
      { id: 'customer', label: 'Customer', text: 'V-0077' },
      { id: 'order', label: 'Contract', text: 'Frame contract of 14 January 2019' },
      { id: 'period', label: 'Period', text: `${monthName(month)} ${year}` },
    ],
    subject: `Forklift lease ${monthName(month)} ${year}`, intro: 'According to our frame contract:',
    lines: [
      { id: 'line-1', text: 'Electric forklift QE 16, cold store version', detail: 'Serial 16-2208, 16-2209, 16-2214, 16-2230', quantity: 4, unit: 'pc', price: 17100 },
      { id: 'line-2', text: 'Battery service, all trucks', detail: 'Water, acid density, charger', quantity: 1, unit: 'month', price: 10200 },
    ],
    closing: [{ id: 'pay-by', text: `We collect the amount from your account on ${printDay(plusDays(date, 25))}.` }],
  }]
}

const months = (year: number, month: number): number => (year - 2018) * 12 + month - 1
const usual = { nordhafen: 88000, ostertor: 59000, brueckenfeld: 37500 }
const known: Record<string, [number, number, number]> = { '2026-11': [84600, 58400, 37000], '2026-12': [92140, 61385, 38260] }
const use = (site: keyof typeof usual, year: number, month: number): number => {
  const exact = known[`${year}-${two(month)}`]
  if (exact !== undefined) return exact[sites.findIndex(({ id }) => id === site)]!
  // Warm months cost more: a cold store works against the summer.
  const season = 1 + 0.16 * Math.sin(((month - 4) / 12) * 2 * Math.PI)
  return Math.round(usual[site] * season * (1 + between(`${site}${year}${month}`, -40, 40) / 1000))
}
const readings = new Map<string, number>()
/** What the meter stood at when the month began. */
function reading(site: keyof typeof usual, year: number, month: number): number {
  const key = `${site}${months(year, month)}`
  const found = readings.get(key)
  if (found !== undefined) return found
  const value = months(year, month) === 0 ? between(site, 1_200_000, 4_800_000) : month === 1 ? reading(site, year - 1, 12) + use(site, year - 1, 12) : reading(site, year, month - 1) + use(site, year, month - 1)
  readings.set(key, value)
  return value
}
/** Hundredths of a cent for a kilowatt hour. */
const rates: Record<number, number> = { 2018: 1462, 2019: 1498, 2020: 1455, 2021: 1610, 2022: 2388, 2023: 2215, 2024: 1937, 2025: 1874, 2026: 1840 }
const meterNumbers = { nordhafen: '1 EMH 004 7716', ostertor: '1 EMH 004 9052', brueckenfeld: '1 EMH 005 1138' }

export const energyDay = lastDay
export function energy(year: number, month: number): Sheet[] {
  const last = year === 2026 && month === 12
  return [{
    kind: 'energy', from: 'cityworks', number: `SW-${year}-${two(month)}-4187`, date: energyDay(year, month), period: `${monthName(month)} ${year}`,
    facts: [
      { id: 'customer', label: 'Customer number', text: '4 000 187' },
      { id: 'contract', label: 'Contract', text: 'Business electricity, monthly market price' },
    ],
    rate: last ? 1834 : rates[year]!,
    meters: sites.map(({ id, name }) => {
      const before = reading(id, year, month)
      return { id: `meter-${id}`, site: name, meter: meterNumbers[id], before, after: before + use(id, year, month), ...(year === 2026 && month === 11 && id === 'brueckenfeld' ? { estimated: true } : {}) }
    }),
    closing: [
      { id: 'pay-by', text: `Please pay by ${printDay(plusDays(energyDay(year, month), 21))}.` },
      { id: 'mix', text: 'Your electricity: 61% wind and sun, 9% other renewable sources, 30% natural gas. CO2: 118 g for a kilowatt hour.' },
    ],
  }]
}

export const lighting = (): Sheet[] => [{
  kind: 'invoice', from: 'lohrmann', title: 'Invoice', number: '1207/27', date: '2027-01-06',
  facts: [
    { id: 'order', label: 'Your order', text: 'of 24 November 2026' },
    { id: 'site', label: 'Site', text: 'Ostertor, hall 2' },
  ],
  subject: 'Lighting hall 2', intro: 'For material and work from 14 to 18 December 2026:', lines: lightingLines(),
  closing: [{ id: 'pay-by', text: 'Payable by 22 January 2027 without deduction. Two years of warranty on the work.' }],
}]
const lightingLines = () => [
  { id: 'line-1', text: 'LED luminaire 4000 K, IP 66, for \u221230 \u00b0C', quantity: 48, unit: 'pc', price: 16850 },
  { id: 'line-2', text: 'Presence and daylight sensor', quantity: 6, unit: 'pc', price: 9400 },
  { id: 'line-3', text: 'Cable, trunking, small parts', quantity: 1, unit: 'lot', price: 124800 },
  { id: 'line-4', text: 'Work, two electricians', quantity: 40, unit: 'h', price: 6500 },
]
export const lightingOffer = (): Sheet[] => [
  {
    kind: 'invoice', from: 'lohrmann', title: 'Offer', number: '1163/26', date: '2026-11-12',
    facts: [{ id: 'site', label: 'Site', text: 'Ostertor, hall 2' }],
    subject: 'Lighting hall 2', intro: 'After our visit on 9 November we offer:', lines: lightingLines(),
    closing: [{ id: 'valid', text: 'Valid until 31 December 2026. The plan of the luminaires is on the next page.' }],
  },
  {
    kind: 'plan', from: 'lohrmann', number: '1163/26-1', title: { id: 'plan-title', text: 'Lighting plan hall 2' }, date: '2026-11-12', rows: 4, lights: 12,
    facts: [
      { id: 'plan-size', label: 'Hall', text: '64.0 m by 24.0 m, 9.5 m high' },
      { id: 'plan-lux', label: 'At floor level', text: '210 lx on average, 140 lx at least' },
      { id: 'plan-power', label: 'Power', text: '48 x 112 W = 5.4 kW (before: 14.4 kW)' },
    ],
  },
]
export const inspectionInvoice = (): Sheet[] => [{
  kind: 'invoice', from: 'eckwardt', title: 'Invoice', number: '27/0031', date: '2027-01-08',
  facts: [
    { id: 'order', label: 'Order', text: 'Yearly plan 2027' },
    { id: 'site', label: 'Place', text: 'Nordhafen, machine room' },
  ],
  subject: 'Inspection of receiver B2', intro: 'For the inspection of 8 January 2027:',
  lines: [
    { id: 'line-1', text: 'Inspection of a pressure receiver, inside and outside', quantity: 1, unit: 'pc', price: 48000 },
    { id: 'line-2', text: 'Report and certificate', quantity: 1, unit: 'pc', price: 7500 },
    { id: 'line-3', text: 'Travel', quantity: 1, unit: 'lot', price: 4500 },
  ],
  closing: [{ id: 'pay-by', text: 'Payable within 14 days.' }],
}]
