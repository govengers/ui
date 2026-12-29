// Who outside sees what, the saved searches, a note on the lease, and what the bell shows.
import { at } from '../model/time'
import type { Activity, Id, Note, Notification, SavedSearch, Share } from '../model/types'

/** `find` answers the id of the document with this paper. */
export function shares(find: (paper: string) => Id): Share[] {
  const share = (given: Pick<Share, 'id' | 'token' | 'title' | 'documents' | 'forWhom' | 'by' | 'ends'> & Partial<Share>): Share => ({ at: at('2027-01-04 09:00'), password: null, download: true, note: '', revokedAt: null, visits: [], ...given })
  return [
    share({ id: 'logs-ostertor', token: 'x7kq2mvn84hrtb', title: 'Temperature logs Ostertor, December', documents: [{ id: find('log:ostertor-2026-12'), version: 1 }], forWhom: 'Brunnhuber Eiskrem, quality', by: 'leyla', at: at('2027-01-04 13:40'), ends: '2027-01-13', visits: [{ at: at('2027-01-05 10:11') }, { at: at('2027-01-12 08:12') }] }),
    share({ id: 'accounts-2025', token: 'b3wfy9pdz6c5kn', title: 'Annual accounts 2025', documents: [{ id: find('accounts:2025'), version: 1 }], forWhom: 'Dr. Pauline Hartig, tax adviser', by: 'ines', at: at('2027-01-04 16:25'), ends: '2027-01-31', password: 'Fischmarkt-22', download: false, visits: [{ at: at('2027-01-05 08:47') }, { at: at('2027-01-07 14:02') }, { at: at('2027-01-08 09:30') }] }),
    share({ id: 'inspections-nordhafen', token: 'm8tgh4r2qxv7ep', title: 'Inspection reports Nordhafen', documents: ['A1:2024-03-12', 'B2:2025-01-10', 'S1:2025-09-02', 'A1:2026-03-10'].map((key) => ({ id: find(`inspection:${key}`), version: 1 })), forWhom: 'Prüfbüro Eckwardt', by: 'henrik', at: at('2026-11-27 11:05'), ends: '2027-02-26', visits: [{ at: at('2026-12-17 15:36') }] }),
    share({ id: 'lighting-hall-2', token: 'e5nzc9k3wj6yfa', title: 'Offer lighting hall 2, with plan', documents: [{ id: find('lighting-offer'), version: 1 }], forWhom: 'Lohrmann & Sohn', by: 'leyla', at: at('2026-12-30 08:20'), ends: '2027-01-29' }),
    share({ id: 'lease-v3', token: 't2vd8bmx4rqh7g', title: 'Lease Ostertor cold hall', documents: [{ id: 'DOC-0412', version: 3 }], forWhom: 'Kanzlei Osterkamp, lawyer of the landlord', by: 'ines', at: at('2026-12-10 10:15'), ends: '2027-01-11', visits: [{ at: at('2026-12-11 09:02') }, { at: at('2027-01-06 17:44') }] }),
  ]
}
export const searches: SavedSearch[] = [
  { id: 'leases-ending', name: 'Leases ending before 2028', query: '', where: [{ key: 'type', values: ['lease'] }, { key: 'endsOn', values: [], days: { from: '', to: '2027-12-31' } }], notify: false },
  { id: 'large-waiting', name: 'Large invoices waiting', query: '', where: [{ key: 'type', values: ['invoice'] }, { key: 'state', values: ['inApproval', 'sentBack'] }, { key: 'gross', values: [], numbers: { from: 10_000 } }], notify: true },
  { id: 'inspections-due', name: 'Inspections due this year', query: '', where: [{ key: 'type', values: ['inspection'] }, { key: 'nextInspection', values: [], days: { from: '2027-01-01', to: '2027-12-31' } }], notify: false },
  { id: 'letters-tessmer', name: 'Letters from Tessmer', query: '', where: [{ key: 'type', values: ['letter'] }, { key: 'from', values: ['Tessmer'] }], notify: false },
]
/** What the person looked for last, the newest first. */
export const lastSearches = ['"notice period"', 'evaporator', 'RE-26-1498', 'temperature probe', 'pallet balance']
/** What the person had open last. */
export const lastOpened: { id: Id; title: string; from: string }[] = [
  { id: 'DOC-1158', title: 'Offer lighting hall 2, with plan', from: 'Lohrmann' }, { id: 'DOC-0412', title: 'Lease Ostertor cold hall', from: 'Tessmer' },
  { id: 'DOC-0988', title: 'Ammonia alarm Nordhafen', from: 'Henrik Aldag' }, { id: 'DOC-1116', title: 'Annual accounts 2025', from: 'Dr. Hartig' },
  { id: 'DOC-1174', title: 'Temperature log Ostertor, December 2026', from: 'Leyla Sandkamp' }, { id: 'DOC-1177', title: 'Storage agreement 2027', from: 'Delwick' },
]
export const notes: Note[] = [
  { id: 'note-1', document: 'DOC-0412', version: 4, page: 1, block: '4.1', x: 0.9, y: 0.8, by: 'henrik', at: at('2027-01-11 08:33'), text: 'Six months is short. Moving 2,000 pallets takes us four.', resolvedAt: null },
  { id: 'note-2', document: 'DOC-0412', version: 3, page: 2, block: '7.1', x: 0.9, y: 0.365, by: 'marta', at: at('2026-12-10 10:02'), text: 'Ask whether they plan solar modules.', resolvedAt: at('2027-01-07 16:25'), resolvedBy: 'ines' },
]
export const activity: Activity[] = [
  { id: 'activity-1', document: 'DOC-0412', by: 'ines', at: at('2026-11-18 14:40'), what: 'tagged', to: 'Original on paper' },
]
export const notifications = (): Notification[] => [
  { id: 'notification-1', by: { name: 'Henrik Aldag', kind: 'person' }, what: 'approved', about: { title: 'Lease Ostertor cold hall', said: 'Roof work only with our consent, that is in now.' }, route: '/documents/DOC-0412?tab=approval', createdAt: at('2027-01-11 08:35'), readAt: null },
  { id: 'notification-2', by: { name: 'Brunnhuber Eiskrem', kind: 'company' }, what: 'opened', about: { title: 'Temperature logs Ostertor, December' }, route: '/sharing?item=logs-ostertor', createdAt: at('2027-01-12 08:12'), readAt: null },
  { id: 'notification-3', by: null, what: 'overdue', about: { title: 'Storage agreement 2027 (Delwick)', person: 'Henrik Aldag' }, route: '/approvals?item=route-DOC-1177', createdAt: at('2027-01-12 07:00'), readAt: at('2027-01-12 09:06') },
]
/** What a document can be tagged with; a person may add to it. */
export const tagNames = ['Refrigeration', 'Energy', 'Forklifts', 'Ammonia', 'Audit 2026', 'Original on paper', 'Claim 2020'] as const
