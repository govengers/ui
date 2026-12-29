// Harkemper Kältetechnik: the overhaul with its offer and service report, the evaporator, and the
// monthly service. The invoice bills 22 hours, the offer says 19; the service report says why.
import { day, monthName } from '../model/time'
import type { Cents, Day } from '../model/types'
import { printDay, printMoney, lineTotals, share } from './print'
import type { InvoiceSheet, Line, Sheet } from './types'

const overhaul = (hours: number, report: string): Line[] => [
  { id: 'line-1', text: 'Overhaul compressor 2', detail: 'Screw compressor, serial 4471-C. Dismantled, measured, rotors ground, reassembled, test run of 4 hours', quantity: 1, unit: 'pc', price: 648000 },
  { id: 'line-2', text: 'Bearing set', detail: 'Drive side and opposite side, article 4471-LS', quantity: 1, unit: 'set', price: 123500 },
  { id: 'line-3', text: 'Refrigeration oil PAO 68', detail: 'Including disposal of the old oil', quantity: 68, unit: 'l', price: 940 },
  { id: 'line-4', text: 'Labour, service technician', detail: report, quantity: hours, unit: 'h', price: 9600 },
]

export const discountPercent = 2

export function overhaulInvoice(): Sheet[] {
  const lines = overhaul(22, '4 to 6 January 2027, service report LS-27-0094')
  const discount = share(lineTotals(lines).gross, discountPercent)
  return [
    {
      kind: 'invoice', from: 'harkemper', title: 'Invoice', number: 'RE-27-0118', date: '2027-01-11',
      facts: [
        { id: 'customer', label: 'Customer no.', text: '20418' },
        { id: 'order', label: 'Your order', text: 'A-26-341 of 9 December 2026' },
        { id: 'site', label: 'Site', text: 'Nordhafen, machine room' },
        { id: 'contact', label: 'Your contact', text: 'Silke Voss' },
      ],
      subject: 'Overhaul of compressor 2', intro: 'For the work of 4 to 6 January 2027 we charge:', lines,
      closing: [
        { id: 'discount', text: `${discountPercent}% discount if paid by 15 January 2027: EUR ${printMoney(discount)}.` },
        { id: 'pay-by', text: 'Otherwise payable in full by 10 February 2027.' },
      ],
    },
    {
      kind: 'delivery', from: 'harkemper', number: 'LS-27-0094', date: '2027-01-06',
      facts: [
        { id: 'report-order', label: 'Order', text: 'A-26-341' },
        { id: 'report-site', label: 'Site', text: 'Nordhafen, machine room' },
        { id: 'report-plant', label: 'Plant', text: 'Compressor 2, serial 4471-C' },
      ],
      goods: [
        { id: 'goods-1', article: '4471-LS', text: 'Bearing set, drive side and opposite side', quantity: '1 set' },
        { id: 'goods-2', article: 'PAO-68-20', text: 'Refrigeration oil PAO 68, can of 20 l', quantity: '3 cans' },
        { id: 'goods-3', article: 'PAO-68', text: 'Refrigeration oil PAO 68, from the barrel', quantity: '8 l' },
      ],
      hours: [
        { id: 'hours-1', day: '2027-01-04', who: 'T. Meinders', time: '07:30 to 16:00', hours: 8 },
        { id: 'hours-2', day: '2027-01-05', who: 'T. Meinders', time: '07:30 to 16:00', hours: 8 },
        { id: 'hours-3', day: '2027-01-06', who: 'T. Meinders', time: '07:30 to 14:00', hours: 6 },
      ],
      remarks: [{ id: 'remark', text: 'Bearing seat on the drive side corroded, reworked on site: 3 h more than offered. Shown to Mr Aldag.' }],
      signedBy: 'H. Aldag', signedOn: '2027-01-06',
    },
  ]
}

export const overhaulOffer = (): Sheet[] => [offer('A-26-341', '2026-12-02', 'Overhaul of compressor 2', overhaul(19, 'As estimated, on site from 4 January 2027'), '2027-01-31', 'Nordhafen, machine room')]
export const evaporatorOffer = (): Sheet[] => [offer('A-27-012', '2027-01-07', 'Evaporator for cold hall 1', [
  { id: 'line-1', text: 'Evaporator, 62 kW at \u221225 \u00b0C', detail: 'Stainless steel tubes, electric defrost, fans with speed control', quantity: 2, unit: 'pc', price: 1435000 },
  { id: 'line-2', text: 'Pipework in stainless steel', detail: 'From the pump group to both units, insulated, tested', quantity: 1, unit: 'lot', price: 498000 },
  { id: 'line-3', text: 'Electrical connection and defrost control', quantity: 1, unit: 'lot', price: 264000 },
  { id: 'line-4', text: 'Crane, removal and disposal of the old units', quantity: 1, unit: 'lot', price: 232000 },
], '2027-02-26', 'Nordhafen, cold hall 1')]

function offer(number: string, date: Day, subject: string, lines: Line[], valid: Day, site: string): InvoiceSheet {
  return {
    kind: 'invoice', from: 'harkemper', title: 'Offer', number, date, subject, lines,
    facts: [
      { id: 'customer', label: 'Customer no.', text: '20418' },
      { id: 'site', label: 'Site', text: site },
      { id: 'contact', label: 'Your contact', text: 'Uwe Harkemper' },
    ],
    intro: 'Thank you for your enquiry. We offer:',
    closing: [
      { id: 'valid', text: `This offer is valid until ${printDay(valid)}.` },
      { id: 'terms', text: 'Hours beyond the estimate are charged only after your written order.' },
    ],
  }
}

const serviceNet: Record<number, Cents> = { 2018: 89200, 2019: 91100, 2020: 92500, 2021: 93800, 2022: 96900, 2023: 99700, 2024: 101800, 2025: 103400, 2026: 104900, 2027: 104900 }
export const serviceDay = (year: number, month: number): Day => day(year, month, month === 1 ? 5 : 18 + (month % 2))
/** The monthly round through the three machine rooms, at the price of the year. */
export function service(year: number, month: number): Sheet[] {
  const net = serviceNet[year]!
  const [first, second] = [Math.round(net * 0.41), Math.round(net * 0.33)]
  const date = serviceDay(year, month)
  return [{
    kind: 'invoice', from: 'harkemper', title: 'Invoice', number: `RE-${String(year).slice(2)}-${String(month * 131 - 74).padStart(4, '0')}`, date,
    facts: [
      { id: 'customer', label: 'Customer no.', text: '20418' },
      { id: 'order', label: 'Contract', text: `W-${year}-0061` },
      { id: 'contact', label: 'Your contact', text: 'Silke Voss' },
    ],
    subject: `Service ${monthName(month)} ${year}`, intro: 'For the monthly service of your refrigeration plants we charge:',
    lines: [
      { id: 'line-1', text: 'Nordhafen, two compressors', detail: 'Oil level, tightness, safety valves, log entry', quantity: 1, unit: 'visit', price: first },
      { id: 'line-2', text: 'Ostertor, one compressor', detail: 'Oil level, tightness, safety valves, log entry', quantity: 1, unit: 'visit', price: second },
      { id: 'line-3', text: 'Brückenfeld, one compressor', detail: 'Oil level, tightness, safety valves, log entry', quantity: 1, unit: 'visit', price: net - first - second },
    ],
    closing: [{ id: 'pay-by', text: 'Payable within 14 days without deduction.' }],
  }]
}
