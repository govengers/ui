// Written by hand: contracts, offers, instructions, data sheets, policies, and three invoices of
// January. The lease and the ammonia alarm have a history.
import { field } from '../model/fields'
import { partnerOf } from '../model/partners'
import { at } from '../model/time'
import { storageTerms, supplierContracts } from '../papers/agreements'
import { premium } from '../papers/insurance'
import { leaseTerms } from '../papers/lease'
import { substances } from '../papers/substances'
import type { Given, GivenVersion } from './make'
import { ok, step } from './make'
import { grossOf, numberOf } from './series'

const version = (number: number, by: string, moment: string, note: string, paper: string, more: Pick<GivenVersion, 'agreed'> = {}): GivenVersion => ({ number, by, at: at(moment), note, paper, ...more })

const storageAgreement = (key: string, more: Partial<Given> = {}): Given => {
  const { customer, places, until, signed } = storageTerms[key]!
  return {
    paper: `storage:${key}`, title: `Storage agreement ${key.slice(-4)}`, type: 'contract', folder: 'contracts-customers', partner: customer, date: signed, endsOn: until, tags: ['Original on paper'], paperCopy: `binder customers, tab ${partnerOf(customer).short[0]}`,
    fields: [field('customer', customer, 'with'), field('places', places, '2.1'), field('term', until, '7.1')], ...more,
  }
}
const ends: Record<string, string> = { forklifts: '2029-01-31', service: '2027-12-31', electricity: '2028-12-31', waste: '2028-12-31', guards: '2028-05-31', pallets: '2027-12-31', quay: '2041-12-31', yard: '2027-12-31' }
const supplier = (key: string, folder: string, tags: string[], more: Partial<Given> = {}): Given => {
  const { partner, title, signed } = supplierContracts[key]!
  const last = supplierContracts[key]!.clauses.at(-1)!.number
  return { paper: `supplier:${key}`, title, type: folder === 'leases' ? 'lease' : 'contract', folder, partner, date: signed, endsOn: ends[key]!, tags, source: 'scan', paperCopy: `binder contracts, ${key}`, fields: [field('supplier', partner, 'from'), field('term', ends[key]!, `${last}.1`)], ...more }
}

const terms = leaseTerms[4]!
const lease: Given = {
  id: 'DOC-0412', title: 'Lease Ostertor cold hall', type: 'lease', state: 'inApproval', folder: 'leases', partner: 'tessmer', date: '2027-01-07', owner: 'marta', tags: ['Original on paper'], paperCopy: 'binder 27-01, sheet 6',
  // The lease of 2022 is the one that runs until the new one is signed.
  endsOn: '2027-03-31', paper: 'lease:4',
  fields: [field('landlord', 'tessmer', 'from'), field('rent', terms.rent, '2.1'), field('rentBefore', leaseTerms[3]!.rent), field('term', terms.until, '3.1'), field('notice', 'six months', '4.1')],
  versions: [
    version(1, 'marta', '2022-03-12 11:05', 'Signed, runs until 31 March 2027', 'lease:1', { agreed: true }), version(2, 'ines', '2026-11-18 14:32', 'First renewal draft for April 2027 onward', 'lease:2'),
    version(3, 'ines', '2026-12-10 09:48', 'Our proposal, sent to the landlord', 'lease:3'), version(4, 'marta', '2027-01-07 16:20', 'Came back from the landlord with changes', 'lease:4'),
  ],
  route: { askedBy: 'marta', at: '2027-01-08 09:12', due: '2027-01-20', message: 'Please read what they changed. The option is gone.', since: '2027-01-08 09:12', steps: [
    { people: ['ines', 'henrik'], rule: 'all', decisions: [ok('henrik', '2027-01-11 08:35', 'Roof work only with our consent, that is in now.')] }, step('marta')] },
}
const ammonia: Given = {
  id: 'DOC-0988', title: 'Ammonia alarm Nordhafen', type: 'instruction', state: 'inApproval', folder: 'instructions', date: '2027-01-07', owner: 'henrik', tags: ['Ammonia'], source: 'created', paper: 'ammonia:7',
  fields: [field('area', 'Machine room and pump room', 'scope.1'), field('valid', '2027-01-25', 'title')],
  versions: [
    version(5, 'henrik', '2025-05-12 13:10', 'Taken over from the paper binder', 'ammonia:5', { agreed: true }), version(6, 'henrik', '2025-06-02 08:25', 'Stages of the new alarm system', 'ammonia:6', { agreed: true }),
    version(7, 'henrik', '2027-01-07 14:05', 'New assembly point, new number of the technician', 'ammonia:7'),
  ],
  route: { askedBy: 'henrik', at: '2027-01-07 14:10', due: '2027-01-22', message: 'The condensers stand at gate 1 since November, so the old point lies downwind.', steps: [step('leyla', ok('leyla', '2027-01-08 07:55')), step('ines')] },
}
const approvedInstruction = { askedBy: 'henrik', at: '2027-01-05 10:30', due: '2027-01-15', steps: [step('leyla', ok('leyla', '2027-01-06 09:20')), step('ines', ok('ines', '2027-01-07 11:42'))] }
const instruction = (key: string, title: string, date: string, number: number, before: [number, string][], more: Partial<Given> = {}): Given => ({
  paper: `instruction:${key}`, title, type: 'instruction', folder: 'instructions', date, owner: 'henrik', source: 'created',
  versions: [...before, [number, date] as [number, string]].map(([each, day], index, all) => version(each, 'henrik', `${day} 09:${10 + index * 7}`, index === all.length - 1 ? 'Checked and dated again' : '', `instruction:${key}`)), ...more,
})
const dataSheetDays: Record<string, string> = { ammonia: '2026-02-04', glycol: '2024-09-12', oil: '2025-10-30', acid: '2023-04-18', peracetic: '2026-06-11', descaler: '2022-08-23', r449a: '2023-05-31', isopropanol: '2024-01-16', thaw: '2021-11-25' }

const offer = (paper: string, title: string, partner: string, date: string, valid: string, more: Partial<Given>): Given => ({
  paper, title, partner, date, type: 'offer', folder: 'offers', state: 'approved', amount: grossOf(paper),
  fields: [field('supplier', partner, 'from'), field('amount', grossOf(paper), 'total'), field('number', numberOf(paper), 'title'), field('valid', valid, 'valid')], ...more,
})
const insurance = (key: string, title: string, date: string, more: Partial<Given> = {}): Given => ({
  paper: `policy:${key}`, title, partner: 'halvard', date, type: 'insurance', folder: 'insurance', amount: premium(key), owner: 'marta', fields: [field('insurer', 'halvard', 'from'), field('premium', premium(key), 'total')], ...more,
})

export const written = (): Given[] => [
  lease, ammonia,
  supplier('quay', 'leases', ['Original on paper'], { title: 'Land lease cold quay Nordhafen', arrivedAt: at('2018-01-04 10:15') }), supplier('yard', 'leases', ['Original on paper'], { title: 'Lease cold store Brückenfeld', arrivedAt: at('2018-01-04 10:32') }),
  supplier('forklifts', 'contracts-suppliers', ['Forklifts'], { title: 'Frame contract forklifts' }), supplier('electricity', 'contracts-suppliers', ['Energy']), supplier('guards', 'contracts-suppliers', []), supplier('pallets', 'contracts-suppliers', []),
  supplier('service', 'contracts-suppliers', ['Refrigeration'], { state: 'approved', arrivedAt: at('2027-01-04 09:30'), route: { askedBy: 'henrik', at: '2027-01-04 09:40', due: '2027-01-08', steps: [step('ines', ok('ines', '2027-01-04 15:18')), step('marta', ok('marta', '2027-01-06 10:05'))] } }),
  supplier('waste', 'contracts-suppliers', [], { state: 'approved', arrivedAt: at('2027-01-05 11:20'), route: { askedBy: 'ines', at: '2027-01-05 11:30', due: '2027-01-12', steps: [step('marta', ok('marta', '2027-01-08 09:44'))] } }),
  storageAgreement('delwick-2027', { state: 'inApproval', arrivedAt: at('2027-01-04 08:40'), route: { askedBy: 'ines', at: '2027-01-04 08:52', due: '2027-01-11', message: 'Do we have 260 places at \u221222 \u00b0C in February?', steps: [step('ines', ok('ines', '2027-01-04 08:52')), step('henrik'), step('marta')] } }),
  ...['brunnhuber-2025', 'aldenkamp-2027', 'morvane-2026', 'stellwagen-2025', 'rindorf-2026', 'ruhnau-2025'].map((key) => storageAgreement(key)),
  offer('overhaul-offer', 'Offer overhaul compressor 2', 'harkemper', '2026-12-02', '2027-01-31', { tags: ['Refrigeration'], owner: 'henrik' }),
  offer('lighting-offer', 'Offer lighting hall 2, with plan', 'lohrmann', '2026-11-12', '2026-12-31', { owner: 'leyla' }),
  offer('evaporator', 'Offer evaporator Nordhafen', 'harkemper', '2027-01-07', '2027-02-26', { tags: ['Refrigeration'], owner: 'henrik', state: 'inApproval', arrivedAt: at('2027-01-08 13:20'), route: { askedBy: 'henrik', at: '2027-01-11 10:02', due: '2027-01-26', message: 'The old units lose 40 kilowatts. Delivery takes 14 weeks, so please before the end of the month.', steps: [step('henrik', ok('henrik', '2027-01-11 10:02')), step('marta')] } }),
  insurance('renewal-2027', 'Insurance renewal 2027', '2026-12-22', { state: 'inApproval', arrivedAt: at('2026-12-29 09:20'), route: { askedBy: 'ines', at: '2027-01-05 09:05', due: '2027-01-14', message: 'Up by 354 EUR, that is the building index.', steps: [step('ines', ok('ines', '2027-01-05 09:05')), step('marta')] } }),
  insurance('policy-2026', 'Policy for buildings, plant and goods 2026', '2026-01-19', { endsOn: '2027-01-31' }), insurance('environment', 'Policy for environmental damage', '2024-03-06'), insurance('transport', 'Policy for goods on the way', '2025-06-24'),
  instruction('alone', 'Alone in the cold room', '2027-01-05', 4, [[2, '2021-10-04'], [3, '2024-10-07']], { state: 'approved', route: approvedInstruction }), instruction('forklift', 'Forklift, check before the shift', '2024-05-06', 3, [[1, '2019-02-11'], [2, '2021-05-10']], { tags: ['Forklifts'] }),
  instruction('arrival', 'Goods in, measuring the temperature', '2025-09-02', 5, [[4, '2023-09-04']]), instruction('power', 'Power failure', '2022-10-17', 2, [[1, '2018-10-22']]),
  ...Object.entries(substances).map(([key, { product }]): Given => ({ paper: `substance:${key}`, title: product, type: 'dataSheet', folder: 'data-sheets', date: dataSheetDays[key]!, owner: 'henrik', source: 'upload', tags: key === 'ammonia' ? ['Ammonia'] : [] })),
]
