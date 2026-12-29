// Who works at Norrholt, those first who play a part here, who builds for the museum with them, and the project the money comes from.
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

const early = { hours: ['06:30', '15:30'] } as const
/** The other 27 of the 38: they read along. No two of all of them have one first name, for @ finds them by it. */
const staff: readonly Person[] = [
  person('birgit', 'Birgit Ohlsen', 'Managing director', 'busy'),
  person('felix', 'Felix Arnold', 'Project lead', 'online'),
  person('leonie', 'Leonie Marsh', 'Project lead', 'offline', { status: 'On leave until Monday' }),
  person('anders', 'Anders Blom', 'Purchasing', 'online'),
  person('rosa', 'Rosa Vidal', 'Finance', 'busy'),
  person('sanne', 'Sanne Jansen', 'Drawings', 'online'),
  person('tarek', 'Tarek Amin', 'Drawings', 'online'),
  person('stefan', 'Stefan Kruse', 'Electrician', 'offline'),
  person('ida', 'Ida Voss', 'Warehouse', 'online', early),
  person('marek', 'Marek Zeman', 'Driver', 'offline', { status: 'On the road', ...early }),
  person('emil', 'Emil Sand', 'Installer', 'offline', early),
  person('carla', 'Carla Nunes', 'Installer', 'offline', early),
  person('henrik', 'Henrik Aas', 'Installer', 'offline', early),
  person('paula', 'Paula Stein', 'Installer', 'offline', early),
  person('bruno', 'Bruno Maas', 'Cabinetmaker', 'offline', early),
  person('signe', 'Signe Holm', 'Cabinetmaker', 'online', early),
  person('dario', 'Dario Conti', 'Cabinetmaker', 'offline', early),
  person('frieda', 'Frieda Lenz', 'Cabinetmaker', 'offline', early),
  person('oskar', 'Oskar Thiel', 'Panel saw and router', 'busy', early),
  person('lotte', 'Lotte Brandt', 'Glazier', 'online', early),
  person('yusuf', 'Yusuf Demir', 'Metalworker', 'offline', early),
  person('greta', 'Greta Pohl', 'Metalworker', 'offline', early),
  person('ravi', 'Ravi Menon', 'Paint shop', 'offline', early),
  person('mila', 'Mila Osei', 'Apprentice', 'offline', early),
  person('timo', 'Timo Falk', 'Apprentice', 'offline', early),
  person('nour', 'Nour Haddad', 'Apprentice', 'offline', early),
  person('jannik', 'Jannik Roos', 'Apprentice', 'offline', early),
]
/** Those of the second workspace: the museum, and whom it has asked for the opening and the loans. */
const partners: readonly Person[] = [
  person('adele', 'Adele Brandis', 'Director, Harbour Museum', 'offline'),
  person('johan', 'Johan Vik', 'Registrar, Harbour Museum', 'online'),
  person('nils', 'Nils Ahrens', 'Exhibitions, Harbour Museum', 'offline'),
  person('katrin', 'Katrin Seidel', 'Press, Harbour Museum', 'online'),
  person('miriam', 'Miriam Stoll', 'Guided tours, Harbour Museum', 'offline'),
  person('selma', 'Selma Kaya', 'Events, Harbour Museum', 'busy'),
  person('owen', 'Owen Pratt', 'Building services, Harbour Museum', 'online'),
  person('lars', 'Lars Engel', 'Security, Harbour Museum', 'online'),
  person('dana', 'Dana Fuchs', 'Caterer', 'offline'),
  person('theo', 'Theo Lindner', 'Sound and stage', 'offline'),
  person('ute', 'Ute Carstens', "Mayor's office", 'offline'),
  person('viktor', 'Viktor Hahn', 'Art transport', 'offline'),
  person('pia', 'Pia Roth', 'Photographer', 'offline'),
]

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
  ...staff, ...partners,
]

/** 6,500.00 EUR for what nobody planned, 3,915.37 of it gone before this morning. */
export const projects: readonly Project[] = [{ id: 'harbour-museum', name: 'Harbour Museum', contingency: 650_000, spent: 391_537 }]

export const rules: Rules = {
  id: me,
  about: 'addressed',
  hours: ['07:30', '17:30'],
  days: [1, 2, 3, 4, 5],
  through: ['seun'],
  words: [],
  levels: { 'lunch-friday': 'none' },
}
