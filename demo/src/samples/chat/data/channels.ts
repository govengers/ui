// The rooms of Norrholt, your place in them, and the conversations between a few.
import { on } from '../time'
import type { Channel, Direct, Seat } from '../types'

type Given = Pick<Channel, 'id' | 'purpose' | 'members' | 'createdBy' | 'createdAt'> & Partial<Channel>
/** Who is in a channel for their work. */
const office = ['birgit', 'felix', 'leonie', 'anders', 'rosa', 'sanne', 'tarek', 'stefan']
const outside = ['ida', 'marek', 'emil', 'carla', 'henrik', 'paula']
const benches = ['bruno', 'signe', 'dario', 'frieda', 'oskar', 'lotte', 'yusuf', 'greta', 'ravi']
const apprentices = ['mila', 'timo', 'nour', 'jannik']
const channel = (given: Given): Channel => ({ kind: 'channel', workspace: 'norrholt', name: given.id, private: false, ...given })

export const channels: readonly Channel[] = [
  channel({
    id: 'harbour-museum', purpose: 'Permanent exhibition, opening Fri 22.01.2027, 18:00', createdBy: 'ines', createdAt: '2026-06-02T09:10:00.000',
    members: ['seun', 'tobias', 'petra', 'ines', 'jonas', 'amira', 'matteo', 'hanne', 'luc', 'kofi', 'wiebke'],
  }),
  channel({ id: 'drawings', purpose: 'Released plans only', createdBy: 'matteo', createdAt: '2024-03-11T10:00:00.000', members: ['matteo', 'kofi', 'ines', 'seun', 'tobias', 'jonas', 'amira', 'sanne', 'tarek', 'felix', 'leonie', 'oskar', 'lotte', 'yusuf', 'bruno', 'emil', 'henrik'] }),
  channel({ id: 'deliveries', purpose: 'Carriers, crates, ramps', createdBy: 'luc', createdAt: '2024-05-02T07:45:00.000', members: ['luc', 'ines', 'seun', 'jonas', 'tobias', 'petra', 'elin', 'marek', 'ida', 'anders', 'emil', 'carla', 'henrik', 'paula'] }),
  channel({ id: 'all-hands', purpose: 'Company news. Elin posts', createdBy: 'elin', createdAt: '2023-01-09T08:00:00.000', members: ['elin', 'ines', 'petra', 'tobias', 'seun', 'jonas', 'amira', 'matteo', 'hanne', 'luc', 'kofi', ...office, ...outside, ...benches, ...apprentices], postOnly: ['elin'] }),
  channel({ id: 'kelder-library', purpose: 'Kelder Street Library, reading room, installation from 08.02.2027', createdBy: 'ines', createdAt: '2026-11-16T11:20:00.000', members: ['ines', 'matteo', 'petra', 'tobias', 'amira', 'sanne', 'bruno', 'anders'] }),
  channel({ id: 'lunch-friday', purpose: 'Who eats where', createdBy: 'elin', createdAt: '2023-02-03T09:30:00.000', members: ['elin', 'jonas', 'kofi', 'amira', 'ines', 'seun', 'ida', 'sanne', 'tarek', 'rosa', 'emil', 'carla', 'bruno', 'signe', 'dario', 'frieda', 'yusuf', 'greta', 'ravi', 'mila', 'timo', 'nour', 'jannik'] }),
  channel({ id: 'quotes', purpose: 'Offers before they go out', private: true, createdBy: 'petra', createdAt: '2024-01-15T13:00:00.000', members: ['petra', 'ines', 'hanne', 'birgit'] }),
  channel({ id: 'safety', purpose: 'Lifting gear, dust, first aid', createdBy: 'tobias', createdAt: '2023-04-17T07:15:00.000', members: ['tobias', 'seun', 'jonas', 'luc', 'ines', 'kofi', 'elin', 'birgit', 'anders', 'sanne', 'tarek', 'stefan', ...outside, ...benches, ...apprentices] }),
  channel({ id: 'workshop', purpose: 'What is on the benches', createdBy: 'tobias', createdAt: '2023-01-09T08:20:00.000', members: ['tobias', 'kofi', 'jonas', 'ines', 'luc', 'seun', ...benches, ...apprentices] }),
  channel({ id: 'glass-and-light', purpose: 'Anti-reflective glass, seals, lamps, lux levels', createdBy: 'amira', createdAt: '2025-02-24T14:05:00.000', members: ['amira', 'tobias', 'seun', 'matteo', 'lotte', 'stefan', 'sanne', 'yusuf', 'emil'] }),
  channel({ id: 'apprentices', purpose: 'Training days and reports', createdBy: 'elin', createdAt: '2024-08-26T08:00:00.000', members: ['elin', 'tobias', 'jonas', ...apprentices] }),
  channel({ id: 'tender-archive-2026', purpose: 'Offers of 2026', createdBy: 'petra', createdAt: '2026-01-07T09:00:00.000', archivedAt: on(8, '15:40'), members: ['petra', 'hanne', 'elin', 'birgit', 'felix', 'leonie'] }),
]

const seat = (id: string, section: string, rank: number, followed = false): Seat => ({ id, section, rank, followed })
/** The headings of your list, in this order. Direct messages have their own. */
export const sections = { project: 'Harbour Museum', rest: 'Channels' } as const
export const seats: readonly Seat[] = [
  seat('harbour-museum', sections.project, 1, true),
  seat('drawings', sections.project, 2, true),
  seat('deliveries', sections.project, 3, true),
  seat('all-hands', sections.rest, 4),
  seat('kelder-library', sections.rest, 5),
  seat('lunch-friday', sections.rest, 6),
  seat('quotes', sections.rest, 7),
  seat('safety', sections.rest, 8),
  seat('workshop', sections.rest, 9),
]

const direct = (id: string, ...people: string[]): Direct => ({ kind: 'direct', id, workspace: 'norrholt', people })
/** The id is the address: /d/seun. */
export const directs: readonly Direct[] = [direct('seun', 'seun'), direct('wiebke', 'wiebke'), direct('petra', 'petra'), direct('hanne', 'hanne'), direct('matteo', 'matteo'), direct('seun-tobias-luc', 'seun', 'tobias', 'luc')]
