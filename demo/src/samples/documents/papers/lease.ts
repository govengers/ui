// The lease of the cold hall at Ostertor in four versions: the running one of 2022, our first draft,
// our proposal, and what the landlord made of it. Clause numbers stay the same through all of them,
// as lawyers keep them, so the comparison finds each clause again.
import { company } from '../model/people'
import { partnerOf } from '../model/partners'
import { printDay, printMoney } from './print'
import type { Clause, ContractSheet, Sheet } from './types'

interface Terms {
  rent: number
  from: string
  until: string
  notice: 'twelve' | 'six'
  option: boolean
  solar: boolean
  signed: boolean
  version: string
}
const running: Terms = { rent: 1765000, from: '2022-04-01', until: '2027-03-31', notice: 'twelve', option: true, solar: false, signed: true, version: 'Signed on 12 March 2022' }
const next: Terms = { ...running, from: '2027-04-01', until: '2030-03-31', signed: false, version: '' }
export const leaseTerms: Record<number, Terms> = {
  1: running,
  2: { ...next, rent: 1790000, version: 'Draft of 18 November 2026' },
  3: { ...next, rent: 1840000, version: 'Draft of 10 December 2026' },
  4: { ...next, rent: 1913600, until: '2032-03-31', notice: 'six', option: false, solar: true, version: 'Draft of 7 January 2027' },
}

const clause = (number: string, heading: string, ...text: string[]): Clause => ({ id: number, number, heading, text: text.map((words, index) => ({ id: `${number}.${index + 1}`, text: words })) })

function clauses({ rent, from, until, notice, option, solar }: Terms): Clause[] {
  return [
    clause('1', 'Premises', 'The landlord lets to the tenant the cold hall at Speicherstraße 6, 26489 Ostertor: 2,840 square metres of cold rooms, 310 square metres of offices and machine room, the loading yard with six docks, and 14 parking spaces.', 'The hall is used for the storage of frozen and chilled food. Any other use needs the written consent of the landlord.'),
    clause('2', 'Rent', `The monthly rent is ${printMoney(rent)} EUR plus value added tax, payable in advance by the third working day of each month. It applies from ${printDay(from)}.`, 'If the consumer price index rises or falls by more than 5 per cent, either side may ask for the rent to be adjusted by the same proportion, not more than once in twelve months.'),
    clause('3', 'Term', `The lease begins on ${printDay(from)} and runs until ${printDay(until)}.`, 'If neither side gives notice, it goes on for one year at a time.'),
    clause('4', 'Notice', `The notice period is ${notice} months to the end of a quarter. Notice must be given in writing.`, 'The right to give notice for good cause remains. A failure of the refrigeration for which the landlord is not responsible is no good cause.'),
    option
      ? clause('5', 'Option to extend', 'The tenant may extend the lease once by five years on the same terms. The tenant tells the landlord in writing no later than nine months before the end of the term.')
      : clause('5', 'Left out'),
    clause('6', 'Maintenance and repair', 'The landlord maintains roof, outer walls, foundations and the yard. The tenant maintains the refrigeration plant, the insulated panels, the doors and the docks.', 'The tenant has the refrigeration plant serviced by a certified company every month and shows the records on request.'),
    clause('7', 'Roof', 'The roof is not part of the premises. The tenant may enter it to service the condensers.', ...(solar ? ['The landlord may install solar modules on the roof. Work above the cold rooms needs the tenant\u2019s written consent.'] : [])),
    clause('8', 'Operating costs', 'Property tax, building insurance, street cleaning and the care of the yard are shared out by floor area. The landlord sends the statement of charges by the end of June of the following year.', 'The tenant has its own contracts for electricity, water and waste.'),
    clause('9', 'Insurance', 'The landlord insures the building against fire, storm, water and hail. The tenant insures the plant, the goods and its liability, and shows the policies once a year.'),
    clause('10', 'Access and signs', 'The landlord may enter the premises on working days after two days of notice, and at once if there is danger. The cold rooms are entered only together with staff of the tenant.', 'The tenant may put its name on the front of the hall and at the gate, up to 12 square metres in all.'),
    clause('11', 'Subletting', 'Customers of the tenant who store goods in the hall are not subtenants. Letting a part of the hall to others needs the written consent of the landlord, who may refuse it only for good cause.'),
    clause('12', 'Return of the premises', 'At the end of the lease the tenant returns the hall swept, defrosted and free of refrigerant. Fixtures the tenant has paid for may stay; the landlord pays their value on that day.', 'A joint record is made of the condition of the floor under the cold rooms.'),
    clause('13', 'Final provisions', 'There are no side agreements. Changes must be made in writing. If one clause is not valid, the others stay in force. The court of Ostertor has jurisdiction.', 'This agreement is made in two copies, one for each side.'),
  ]
}

/** Which clauses stand on which page. */
const pages = [['1', '2', '3', '4'], ['5', '6', '7', '8', '9'], ['10', '11', '12', '13']]

export function lease(version: number): Sheet[] {
  const terms = leaseTerms[version]!
  const all = clauses(terms)
  const landlord = partnerOf('tessmer')
  return pages.map((numbers, index): ContractSheet => ({
    kind: 'contract', from: 'tessmer', title: { id: 'title', text: 'Lease agreement' }, subtitle: 'Cold hall Ostertor', version: terms.version, page: index + 1, pages: pages.length,
    clauses: all.filter(({ number }) => numbers.includes(number)),
    ...(index === 0 ? { parties: [
      { id: 'from', role: 'landlord', name: landlord.name, address: landlord.address.join(', ') },
      { id: 'with', role: 'tenant', name: company.name, address: company.address.join(', ') },
    ] } : {}),
    ...(index === pages.length - 1 ? { signatures: [
      { place: terms.signed ? 'Ostertor, 12 March 2022' : 'Ostertor,', name: 'Adelheid Tessmer', role: 'for the landlord', signed: terms.signed },
      { place: terms.signed ? 'Nordhafen, 12 March 2022' : 'Nordhafen,', name: 'Marta Wieczorek', role: 'for the tenant', signed: terms.signed },
    ] } : {}),
  }))
}
