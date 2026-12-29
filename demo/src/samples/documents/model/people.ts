// Who works at Velbrink Cold Storage, and the company as its own papers name it.
import type { Partner, Person } from './types'

export const me = 'ines'

export const people: Person[] = [
  { id: 'ines', name: 'Ines Kollmar', role: 'Head of administration' },
  { id: 'marta', name: 'Marta Wieczorek', role: 'Managing director' },
  { id: 'henrik', name: 'Henrik Aldag', role: 'Technical manager' },
  { id: 'jonas', name: 'Jonas Behrends', role: 'Accounting' },
  { id: 'leyla', name: 'Leyla Sandkamp', role: 'Site manager Ostertor' },
]

const names = new Map(people.map((person) => [person.id, person]))
export const personOf = (id: string): Person => names.get(id) ?? { id, name: id, role: '' }

export const company: Partner = {
  id: 'velbrink',
  name: 'Velbrink Cold Storage GmbH',
  short: 'Velbrink',
  what: 'Cold stores at Nordhafen, Ostertor and Brückenfeld',
  address: ['Am Kaltkai 14', '26481 Nordhafen'],
  phone: '+49 4931 5520-0',
  email: 'office@velbrink-cold.example',
  register: 'Managing director Marta Wieczorek, Nordhafen Local Court HRB 20817, VAT DE 287 415 902',
  bank: { name: 'Deichbank Nordhafen', iban: 'DE75 2839 0177 0041 2286 03' },
}
