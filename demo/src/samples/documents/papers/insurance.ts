// Halvard Mutual: the policies, as letters with a table whose premiums add up.
import { company } from '../model/people'
import { printMoney } from './print'
import type { Sheet } from './types'

interface Policy {
  subject: string
  number: string
  date: string
  intro: string
  rows: [what: string, insured: string, premium: number][]
  after: string[]
}
export const policies: Record<string, Policy> = {
  'renewal-2027': { subject: 'Your insurance from 1 February 2027', number: 'HM-7710-04', date: '2026-12-22', intro: 'Your policy ends on 31 January 2027. We offer to renew it for one year. The sums follow the building price index; the deductible stays at 2,500.00 EUR for each claim.', rows: [['Buildings and refrigeration plant', '6,200,000', 421600], ['Goods in store', '3,500,000', 318500], ['Breakdown of machines', '850,000', 156300]], after: ['If you agree, please sign and send this letter back by 14 January 2027. Without your answer the cover ends on 31 January.'] },
  'policy-2026': { subject: 'Policy for buildings, plant and goods 2026', number: 'HM-7710-03', date: '2026-01-19', intro: 'This is your policy for the year from 1 February 2026 until 31 January 2027.', rows: [['Buildings and refrigeration plant', '5,960,000', 405300], ['Goods in store', '3,350,000', 304900], ['Breakdown of machines', '850,000', 150800]], after: ['A claim must be reported within three working days. Keep damaged parts until our assessor has seen them.'] },
  'environment': { subject: 'Policy for environmental damage', number: 'HM-8802-01', date: '2024-03-06', intro: 'This policy covers damage by leaking refrigerant and oil to soil and water, on your sites and beside them.', rows: [['Ammonia plants, three sites', '5,000,000', 238400], ['Oil store', '1,000,000', 41600]], after: ['The policy goes on every year on 1 April unless one side gives notice three months before.'] },
  'transport': { subject: 'Policy for goods on the way', number: 'HM-9134-02', date: '2025-06-24', intro: 'This policy covers goods you move between your sites, or have moved by others.', rows: [['For each lorry', '120,000', 96200], ['Cooling failure on the way', '60,000', 54700]], after: ['The temperature record of the truck has to be kept for each trip. Without it a cooling failure is not covered.'] },
}
export const premium = (key: string): number => policies[key]!.rows.reduce((sum, [, , cents]) => sum + cents, 0)
export function policy(key: string): Sheet[] {
  const { subject, number, date, intro, rows, after } = policies[key]!
  return [{
    kind: 'letter', from: 'halvard', date, to: [company.name, ...company.address], facts: [{ id: 'policy', label: 'Policy', text: number }],
    subject: { id: 'subject', text: subject }, salutation: 'Dear Ms Wieczorek,', body: [{ id: 'text-1', text: intro }],
    table: { head: ['Covered', 'Sum insured, EUR', 'Premium a year, EUR'], rows: [...rows.map(([what, insured, cents], index) => ({ id: `row-${index + 1}`, cells: [what, insured, printMoney(cents)] })), { id: 'total', cells: ['Total', '', printMoney(premium(key))] }] },
    after: after.map((text, index) => ({ id: `after-${index + 1}`, text })),
    closing: 'Yours sincerely,', signature: { name: 'Halvor Steen', role: 'Commercial customers' },
  }]
}
