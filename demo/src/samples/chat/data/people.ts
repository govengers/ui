// Who works at Norrholt, as far as they play a part here, and the project the money comes from.
import { on } from '../time'
import type { Person, Project, Rules, Workspace } from '../types'

export const me = 'ines'
export const workspaces: readonly Workspace[] = [
  { id: 'norrholt', name: 'Norrholt' },
  { id: 'partners', name: 'Harbour Museum partners' },
]
/** What Ines looked for in the last days, the newest first. */
export const searches = ['HM-204', 'label proof', 'suction lifter', 'trade fair', 'contingency']
export const lastVisit = on(18, '17:34')

const office = ['08:00', '17:00'] as const
const person = (id: string, name: string, role: string, presence: Person['presence'], more: Partial<Person> = {}): Person => ({ id, name, role, presence, hoursAhead: 0, hours: office, ...more })

export const people: readonly Person[] = [
  person('ines', 'Ines Varga', 'Project lead', 'online'),
  person('petra', 'Petra Halloran', 'Purchasing', 'online'),
  person('tobias', 'Tobias Renk', 'Workshop lead', 'busy', { status: 'On the big saw until 10:00', hours: ['06:30', '15:30'] }),
  person('seun', 'Seun Adeyi', 'Site lead', 'online', { status: 'At the museum, gallery 2', hours: ['07:00', '16:00'] }),
  person('jonas', 'Jonas Weidt', 'Installer', 'online', { hours: ['07:00', '16:00'] }),
  person('amira', 'Amira Tolan', 'Lighting', 'offline', { status: 'Back at 11:00' }),
  person('matteo', 'Matteo Brisk', 'Drawings', 'offline', { status: 'Works from Porto', hoursAhead: -1 }),
  person('hanne', 'Hanne Sorby', 'Finance', 'busy', { status: 'Year-end close until Thursday' }),
  person('luc', 'Luc Ferrand', 'Logistics', 'online', { status: 'On the road', hours: ['06:00', '15:00'] }),
  person('kofi', 'Kofi Lund', 'Graphics and labels', 'online'),
  person('elin', 'Elin Strand', 'Office', 'online'),
  person('wiebke', 'Wiebke Ohm', 'Conservator, Harbour Museum', 'offline', { guest: true, hours: ['09:00', '18:00'] }),
  person('deliveries-app', 'Deliveries', 'App', 'offline', { app: true }),
]

/** 6,500.00 EUR for what nobody planned, 3,915.00 of it gone before this morning. */
export const projects: readonly Project[] = [{ id: 'harbour-museum', name: 'Harbour Museum', contingency: 650_000, spent: 391_500 }]

export const rules: Rules = {
  id: me,
  about: 'addressed',
  hours: ['07:30', '17:30'],
  days: [1, 2, 3, 4, 5],
  through: ['seun'],
  words: [],
  levels: { 'lunch-friday': 'none' },
}
