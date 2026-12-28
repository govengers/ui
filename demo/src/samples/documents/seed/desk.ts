// What waits for Ines on the morning of January 12, 2027: two invoices to approve (the lease and the
// instruction wait in seed/contracts.ts) and the post, five papers in five different conditions.
import { field } from '../model/fields'
import { at } from '../model/time'
import type { Field } from '../model/types'
import { discountPercent } from '../papers/refrigeration'
import { nextInspection } from '../papers/sites'
import { share } from '../papers/print'
import { ok, step, type Given } from './make'
import { grossOf, numberOf, usualRoute } from './series'

const readFrom = (paper: string, partner: string, payBy: string): Field[] => [field('supplier', partner, 'from'), field('amount', grossOf(paper), 'total'), field('number', numberOf(paper), 'title'), field('payBy', payBy, 'pay-by')]
const overhaul = grossOf('overhaul')

export const desk = (): Given[] => [
  {
    id: 'DOC-1187', title: 'Invoice RE-27-0118', paper: 'overhaul', type: 'invoice', state: 'inApproval', folder: 'invoices-2027', partner: 'harkemper', date: '2027-01-11', amount: overhaul, tags: ['Refrigeration'], owner: 'jonas', arrivedAt: at('2027-01-11 11:47'),
    fields: [field('supplier', 'harkemper', 'from'), field('amount', overhaul, 'total'), field('discount', share(overhaul, discountPercent), 'discount'), field('discountUntil', '2027-01-15', 'discount'), field('order', 'paper:overhaul-offer', 'order'), field('payBy', '2027-02-10', 'pay-by')],
    route: { askedBy: 'jonas', at: '2027-01-11 15:42', due: '2027-01-15', message: 'The discount ends on Friday.', steps: [step('jonas', ok('jonas', '2027-01-11 15:42')), step('ines'), step('marta')] },
  },
  {
    id: 'DOC-1186', title: 'Forklift lease January 2027', paper: 'forklift:2027-01', type: 'invoice', state: 'inApproval', folder: 'invoices-2027', partner: 'quandel', date: '2027-01-04', amount: grossOf('forklift:2027-01'), tags: ['Forklifts'], owner: 'jonas', arrivedAt: at('2027-01-11 09:16'),
    fields: [...readFrom('forklift:2027-01', 'quandel', '2027-01-29'), field('order', 'paper:supplier:forklifts', 'order')],
    route: { askedBy: 'jonas', at: '2027-01-11 15:44', due: '2027-01-29', steps: [step('jonas', ok('jonas', '2027-01-11 15:44')), step('ines')] },
  },
  // Three more of January, already on their way or done.
  {
    title: 'Lighting hall 2', paper: 'lighting', type: 'invoice', state: 'inApproval', folder: 'invoices-2027', partner: 'lohrmann', date: '2027-01-06', amount: grossOf('lighting'), owner: 'jonas', arrivedAt: at('2027-01-07 08:55'), fields: readFrom('lighting', 'lohrmann', '2027-01-22'),
    route: { askedBy: 'jonas', at: '2027-01-07 13:20', due: '2027-01-22', steps: [step('jonas', ok('jonas', '2027-01-07 13:20')), step('ines', ok('ines', '2027-01-08 10:31')), step('marta')] },
  },
  { title: 'Service January 2027', paper: 'service:2027-01', type: 'invoice', folder: 'invoices-2027', partner: 'harkemper', date: '2027-01-05', amount: grossOf('service:2027-01'), tags: ['Refrigeration'], owner: 'jonas', fields: readFrom('service:2027-01', 'harkemper', '2027-01-19'), arrivedAt: at('2027-01-06 09:41'), route: { ...usualRoute('service:2027-01', '2027-01-03', 0), due: '2027-01-19' } },
  { title: 'Inspection of receiver B2', paper: 'inspection-invoice', type: 'invoice', folder: 'invoices-2027', partner: 'eckwardt', date: '2027-01-08', amount: grossOf('inspection-invoice'), tags: ['Ammonia'], owner: 'jonas', fields: readFrom('inspection-invoice', 'eckwardt', '2027-01-22'), arrivedAt: at('2027-01-08 14:12'), route: { askedBy: 'jonas', at: '2027-01-11 08:30', due: '2027-01-22', steps: [step('jonas', ok('jonas', '2027-01-11 08:30')), step('ines', ok('ines', '2027-01-11 11:20'))] } },
  // The post.
  {
    id: 'DOC-1189', title: 'Electricity December 2026', paper: 'energy:2026-12', type: 'invoice', state: 'incoming', partner: 'cityworks', date: '2026-12-31', amount: grossOf('energy:2026-12'), tags: ['Energy'], arrivedAt: at('2027-01-11 14:20'), suggestedFolder: 'invoices-2026', fields: readFrom('energy:2026-12', 'cityworks', '2027-01-21'),
  },
  {
    id: 'DOC-1190', title: 'Storage agreement 2027', paper: 'storage:brunnhuber-2027', type: 'contract', state: 'incoming', partner: 'brunnhuber', date: '2027-01-08', endsOn: '2028-12-31', arrivedAt: at('2027-01-11 16:05'), suggestedFolder: 'contracts-customers',
    fields: [field('customer', 'brunnhuber', 'from'), field('places', 420, '2.1'), field('term', '2028-12-31', '7.1')],
  },
  { id: 'DOC-1191', title: 'Photo of a letter', paper: 'letter-photo:charges:tessmer:2026-12-29', state: 'incoming', date: null, source: 'scan', arrivedAt: at('2027-01-12 08:31') },
  {
    id: 'DOC-1192', title: 'Receiver B2, inspection January 2027', paper: 'inspection:B2:2027-01-08', type: 'inspection', state: 'incoming', partner: 'eckwardt', date: '2027-01-08', source: 'scan', tags: ['Ammonia'], arrivedAt: at('2027-01-12 08:32'), suggestedFolder: 'nordhafen',
    fields: [field('object', 'Receiver B2', 'object'), field('inspected', '2027-01-08', 'inspected'), field('nextInspection', nextInspection('2027-01-08'), 'next', 'Read as 2029, the scan is faint. Please check.')],
  },
  { id: 'DOC-1193', title: 'Forklift lease January 2027', paper: 'forklift-scan:2027-01', type: 'invoice', state: 'incoming', partner: 'quandel', date: '2027-01-04', amount: grossOf('forklift-scan:2027-01'), source: 'scan', arrivedAt: at('2027-01-12 08:34'), suggestedFolder: 'invoices-2027', duplicateOf: 'DOC-1186', fields: readFrom('forklift-scan:2027-01', 'quandel', '2027-01-29') },
]

/** Two in the trash; they are not counted anywhere else. */
export const trashed = (): Given[] => [
  { title: 'Lease Ostertor, old draft', paper: 'lease:2', type: 'lease', state: 'draft', folder: 'leases', partner: 'tessmer', date: '2026-11-18', arrivedAt: at('2026-11-18 14:20'), trashedAt: at('2027-01-11 10:02') },
  { title: 'Menu for the summer party', paper: 'letter:menu:stellwagen:2026-06-02', type: null, state: 'draft', folder: 'letters-2026', partner: 'stellwagen', date: '2026-06-02', arrivedAt: at('2026-06-02 12:44'), trashedAt: at('2026-12-18 16:30') },
]
