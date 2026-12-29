// Storage agreements with customers, on our own paper, and the contracts of our suppliers. A
// customer's agreement is the same text with their places, temperature and dates in it.
import { company } from '../model/people'
import { partnerOf } from '../model/partners'
import type { Day, Id } from '../model/types'
import { printDay, printMoney, printNumber } from './print'
import type { Clause, ContractSheet, Sheet } from './types'

export interface StorageTerms {
  customer: Id
  goods: string
  places: number
  site: string
  celsius: string
  /** For one pallet and week, in cents. */
  price: number
  signed: Day
  from: Day
  until: Day
  notice: string
  person: string
  scan?: boolean
}
export const storageTerms: Record<string, StorageTerms> = {
  'delwick-2027': { customer: 'delwick', goods: 'frozen dough and pastry', places: 260, site: 'Ostertor', celsius: '\u221222', price: 412, signed: '2027-01-04', from: '2027-02-01', until: '2028-01-31', notice: 'three', person: 'Ruth Delwick' },
  'brunnhuber-2027': { customer: 'brunnhuber', goods: 'ice cream', places: 420, site: 'Ostertor', celsius: '\u221226', price: 468, signed: '2027-01-08', from: '2027-01-01', until: '2028-12-31', notice: 'six', person: 'Vroni Brunnhuber', scan: true },
  'brunnhuber-2025': { customer: 'brunnhuber', goods: 'ice cream', places: 360, site: 'Ostertor', celsius: '\u221226', price: 441, signed: '2024-12-12', from: '2025-01-01', until: '2026-12-31', notice: 'six', person: 'Vroni Brunnhuber' },
  'aldenkamp-2027': { customer: 'aldenkamp', goods: 'frozen fish', places: 540, site: 'Nordhafen', celsius: '\u221224', price: 435, signed: '2026-12-17', from: '2027-01-01', until: '2029-12-31', notice: 'six', person: 'Harm Aldenkamp' },
  'morvane-2026': { customer: 'morvane', goods: 'frozen berries', places: 310, site: 'Brückenfeld', celsius: '\u221222', price: 398, signed: '2026-05-20', from: '2026-06-01', until: '2027-10-31', notice: 'three', person: 'Isabeau Morvane' },
  'stellwagen-2025': { customer: 'stellwagen', goods: 'cooked meals', places: 95, site: 'Brückenfeld', celsius: '\u221220', price: 452, signed: '2025-08-14', from: '2025-09-01', until: '2027-08-31', notice: 'three', person: 'Dirk Stellwagen' },
  'rindorf-2026': { customer: 'rindorf', goods: 'packed meat', places: 275, site: 'Ostertor', celsius: '\u221222', price: 429, signed: '2026-02-23', from: '2026-03-01', until: '2028-02-29', notice: 'six', person: 'Ute Rindorf' },
  'ruhnau-2025': { customer: 'ruhnau', goods: 'medicines in transit', places: 48, site: 'Nordhafen', celsius: '+5', price: 1290, signed: '2025-03-28', from: '2025-04-01', until: '2030-03-31', notice: 'twelve', person: 'Dr. Mechthild Ruhnau' },
}

const clause = (number: number, heading: string, ...text: string[]): Clause => ({ id: String(number), number: String(number), heading, text: text.map((words, index) => ({ id: `${number}.${index + 1}`, text: words })) })

export function storage(key: string): Sheet[] {
  const terms = storageTerms[key]!
  const customer = partnerOf(terms.customer)
  const clauses = [
    clause(1, 'What we store', `Velbrink stores ${terms.goods} for the customer at ${terms.site}. The goods stay the property of the customer.`, 'The customer says in writing before the first delivery how the goods have to be treated, and which of them may not stand side by side.'),
    clause(2, 'Places', `The customer has ${printNumber(terms.places)} pallet places. If more are needed, Velbrink offers what is free at the price of this agreement.`, 'A place is one euro pallet of up to 1,000 kilograms and 1.80 metres.'),
    clause(3, 'Temperature', `The room is kept at ${terms.celsius} \u00b0C with a tolerance of 2 degrees. Velbrink records it every 15 minutes and keeps the record for three years.`, 'If the tolerance is left for more than 60 minutes, Velbrink tells the customer at once, by telephone at any hour.'),
    clause(4, 'Goods in and goods out', 'Lorries are loaded on working days between 05:00 and 20:00, with a time slot booked by 14:00 of the day before.', 'The core temperature is measured on arrival. Goods above the limit are taken in only after the customer has agreed.'),
    clause(5, 'Price', `A place costs ${printMoney(terms.price)} EUR a week plus value added tax. Each movement in or out costs 3.85 EUR a pallet.`, 'Prices follow the price of electricity once a year, on 1 January, by a third of its change.'),
    clause(6, 'Liability', 'Velbrink is liable for damage from a failure of the plant and from handling, up to 25 EUR for each kilogram. The goods are insured against fire and water at their purchase price.', 'Damage has to be reported in writing: what can be seen, on the day of delivery; everything else within seven days.'),
    clause(7, 'Term and notice', `The agreement runs from ${printDay(terms.from)} until ${printDay(terms.until)}.`, `The notice period is ${terms.notice} months. Without notice the agreement goes on for one year at a time.`),
    clause(8, 'Stock and pallets', 'Velbrink sends the stock list on the first working day of each month. Differences are cleared within ten days; after that the list counts as agreed.', 'Euro pallets are exchanged one for one. The balance is drawn up on 30 June and on 31 December.'),
    clause(9, 'Invoices', 'Velbrink sends one invoice a month, payable within 14 days. Until an invoice that is due has been paid, Velbrink may hold back goods up to twice its amount.'),
    clause(10, 'Audits', 'The customer and its auditors may see the rooms and the records on working days, after one day of notice. In an emergency they may come at any time, together with the site manager.'),
    clause(11, 'When the plant fails', 'Velbrink keeps a plan for each site and tries it out once a year. If a room cannot be brought back within four hours, the goods are moved to another site or to a partner, at Velbrink\u2019s cost.', 'The customer names a person who can be reached day and night and may decide on the goods.'),
    clause(12, 'Final provisions', 'There are no side agreements. Changes must be made in writing, this clause included. German law applies. The court of Nordhafen has jurisdiction.'),
  ]
  const pages = [['1', '2', '3', '4'], ['5', '6', '7', '8', '9'], ['10', '11', '12']]
  return pages.map((numbers, index): ContractSheet => ({
    kind: 'contract', from: 'velbrink', title: { id: 'title', text: 'Storage agreement' }, subtitle: customer.name, version: `Signed on ${printDay(terms.signed)}`, page: index + 1, pages: pages.length,
    clauses: clauses.filter(({ number }) => numbers.includes(number)),
    ...(terms.scan ? { wear: 'scan' as const } : {}),
    ...(index === 0 ? { parties: [{ id: 'from', role: 'Velbrink', name: company.name, address: company.address.join(', ') }, { id: 'with', role: 'the customer', name: customer.name, address: customer.address.join(', ') }] } : {}),
    ...(index === pages.length - 1 ? { signatures: [
      { place: `Nordhafen, ${printDay(terms.signed)}`, name: 'Marta Wieczorek', role: company.name, signed: key !== 'delwick-2027' },
      { place: `${customer.address[1]!.slice(6)}, ${printDay(terms.signed)}`, name: terms.person, role: customer.name, signed: true },
    ] } : {}),
  }))
}

interface SupplierContract {
  partner: Id
  title: string
  subtitle: string
  signed: Day
  person: string
  clauses: Clause[]
}
export const supplierContracts: Record<string, SupplierContract> = {
  forklifts: { partner: 'quandel', title: 'Frame contract', subtitle: 'Lease and workshop for four forklifts', signed: '2019-01-14', person: 'Arndt Quandel', clauses: [
    clause(1, 'Trucks', 'Quandel leases four electric forklifts QE 16 in the cold store version to Velbrink. The serial numbers are 16-2208, 16-2209, 16-2214 and 16-2230.'),
    clause(2, 'Rate', 'A truck costs 171.00 EUR a month, the battery service 102.00 EUR a month for all of them, plus value added tax. The rate is fixed for ten years.'),
    clause(3, 'Workshop', 'Quandel repairs a truck within one working day or brings another one. Tyres and forks are part of the rate.'),
    clause(4, 'Term', 'The contract runs until 31 January 2029. The notice period is three months.'),
  ] },
  service: { partner: 'harkemper', title: 'Service contract 2027', subtitle: 'Refrigeration plants at three sites', signed: '2027-01-06', person: 'Uwe Harkemper', clauses: [
    clause(1, 'Work', 'Harkemper services the ammonia plants at Nordhafen, Ostertor and Brückenfeld once a month and enters the results in the plant log.'),
    clause(2, 'Price', 'The monthly flat rate is 1,049.00 EUR plus value added tax. Overhauls and spare parts are ordered one by one, on a written offer.'),
    clause(3, 'Stand-by', 'A technician answers the stand-by number day and night and is on site within 90 minutes: +49 4931 80447-99.'),
    clause(4, 'Term', 'The contract runs from 1 January until 31 December 2027 and goes on for a year unless one side gives notice by 30 September.'),
  ] },
  electricity: { partner: 'cityworks', title: 'Supply contract', subtitle: 'Business electricity, three meters', signed: '2025-10-22', person: 'Wiebke Tammen', clauses: [
    clause(1, 'Supply', 'City Works supplies the meters 1 EMH 004 7716, 1 EMH 004 9052 and 1 EMH 005 1138 with electricity from 1 January 2026.'),
    clause(2, 'Price', 'The price follows the monthly market price. City Works publishes it by the fifth of the month.'),
    clause(3, 'Meter readings', 'The meters are read remotely. If a reading is missing, City Works estimates it, marks it on the bill and corrects it with the next one.'),
    clause(4, 'Term', 'The contract runs until 31 December 2028. The notice period is six months.'),
  ] },
  waste: { partner: 'brackmann', title: 'Waste contract 2027', subtitle: 'Cardboard, film and residual waste', signed: '2027-01-08', person: 'Kai Brackmann', clauses: [
    clause(1, 'Containers', 'Brackmann places two containers for cardboard and film at Nordhafen and one each at Ostertor and Brückenfeld, and empties them every Thursday.'),
    clause(2, 'Price', 'Residual waste costs 184.00 EUR a tonne. Clean cardboard is credited at the monthly index.'),
    clause(3, 'Term', 'The contract runs until 31 December 2028. The notice period is three months.'),
  ] },
  guards: { partner: 'luedemann', title: 'Guard contract', subtitle: 'Alarm control room and night rounds', signed: '2023-06-01', person: 'Gesa Lüdemann', clauses: [
    clause(1, 'Control room', 'The control room receives fire, ammonia and temperature alarms from all three sites and calls the persons on the list, in their order.'),
    clause(2, 'Rounds', 'A guard walks round each site twice a night, at changing times, and writes down open doors and unusual noises.'),
    clause(3, 'Price and term', 'The service costs 1,390.00 EUR a month plus value added tax. The contract runs until 31 May 2028. The notice period is three months.'),
  ] },
  pallets: { partner: 'norvik', title: 'Pallet pool agreement', subtitle: 'Exchange of euro pallets', signed: '2024-02-19', person: 'Ture Norvik', clauses: [
    clause(1, 'Exchange', 'Norvik exchanges broken euro pallets for good ones, one for one, up to 400 a month.'),
    clause(2, 'Balance', 'Both sides count on 30 June and 31 December. A missing pallet costs 14.50 EUR.'),
    clause(3, 'Term', 'The agreement runs until 31 December 2027. The notice period is one month.'),
  ] },
  quay: { partner: 'port', title: 'Land lease', subtitle: 'Plot at the cold quay, Nordhafen', signed: '2011-11-30', person: 'Harbour master Enno Fooken', clauses: [
    clause(1, 'Plot', 'The port lets 11,600 square metres at Am Kaltkai 14 to Velbrink to run a cold store. The building belongs to Velbrink.'),
    clause(2, 'Ground rent', 'The ground rent is 4,060.00 EUR a month. It is reviewed every five years.'),
    clause(3, 'Quay', 'Velbrink may use berth 7 on two days a week. Other days are booked with the harbour master.'),
    clause(4, 'Term', 'The lease runs until 31 December 2041. The notice period is twenty-four months.'),
  ] },
  yard: { partner: 'grotjahn', title: 'Lease agreement', subtitle: 'Cold store Brückenfeld', signed: '2017-12-04', person: 'Hinrich Grotjahn', clauses: [
    clause(1, 'Premises', 'The landlord lets the cold store on the Grotjahn estate with 1,960 square metres, the yard and the scale.'),
    clause(2, 'Rent', 'The rent is 9,870.00 EUR a month. It rises by 1.5 per cent every second year.'),
    clause(3, 'Way in', 'Lorries use the north gate only. The yard gate stays open for the harvest between July and September.'),
    clause(4, 'Term and notice', 'The lease runs from 1 January 2018 until 31 December 2027. The notice period is six months; without notice it goes on for two years.'),
  ] },
}
export function supplierContract(key: string): Sheet[] {
  const { partner, title, subtitle, signed, person, clauses } = supplierContracts[key]!
  const other = partnerOf(partner)
  return [{
    kind: 'contract', from: partner, title: { id: 'title', text: title }, subtitle, version: `Signed on ${printDay(signed)}`, page: 1, pages: 1, clauses,
    parties: [{ id: 'from', role: other.short, name: other.name, address: other.address.join(', ') }, { id: 'with', role: 'Velbrink', name: company.name, address: company.address.join(', ') }],
    signatures: [
      { place: `${other.address.at(-1)!.replace(/^.*\d{5} /, '')}, ${printDay(signed)}`, name: person, role: other.name, signed: true },
      { place: `Nordhafen, ${printDay(signed)}`, name: 'Marta Wieczorek', role: company.name, signed: true },
    ],
  }]
}
