// The house of a small theatre: who works there, in which department, and who is away at the moment. One
// table, for a directory of people under words instead of letters.

import { faceOf } from './pictures'
import { worldOf } from './world'

export interface TheatrePerson {
  id: string
  name: string
  job: string
  department: string
  email: string
  /** The address of a picture; null for none. */
  picture: string | null
  /** Away until that day; null for somebody who is there. */
  backAt: string | null
}

/** Name, job, whose picture it is in demo/public/faces, days until one is back. */
const house: Readonly<Record<string, readonly (readonly [name: string, job: string, face?: string, away?: number])[]>> = {
  'Costume and make-up': [
    ['Agnes Rautenberg', 'Head of costume', 'Silke Uhlig'], ['Noor van Dijk', 'Make-up artist', 'Elif Aydın'], ['Pia Lorenzen', 'Tailor', 'Greta Lührs'], ['Teresa Vidal', 'Dresser'],
  ],
  Ensemble: [
    ['Amara Nwosu', 'Actor'], ['Bastian Rehm', 'Actor', 'Lars Imhoff'], ['Caspar Holm', 'Actor', 'Bram Zonneveld', 9], ['Edda Sievers', 'Actor', 'Solène Marchal'],
    ['Emil Okafor', 'Actor', 'Daniel Owusu'], ['Hana Mori', 'Actor', 'Mina Kwon'], ['Leonie Falk', 'Actor', 'Dana Ellison'], ['Marta Quint', 'Actor', 'Camille Weiss', 9], ['Ruben Asch', 'Actor', 'Hannes Petersen'],
  ],
  'Front of house': [
    ['Birgit Ahlers', 'Box office', 'Hedda Lindqvist'], ['Dilan Şahin', 'Bar', 'Luca Bernasconi'], ['Fiona Marsh', 'House manager', 'Imogen Hargreave'], ['Oskar Lindemann', 'Usher'],
  ],
  Music: [['Clara Jessen', 'Répétiteur', 'Maike Fokken'], ['Marek Zelenka', 'Musical director', 'Davide Marchetti']],
  'Stage and light': [
    ['Anand Rao', 'Head of light', 'Sanjay Mehta'], ['Finn Ostermann', 'Stagehand', 'Timo Albers'], ['Judith Kerner', 'Stage manager', 'Henrike Voß'], ['Paula Reyes', 'Sound', 'Inés Llorente', 3], ['Wim Dekker', 'Rigger', 'Reto Zwahlen'],
  ],
  Workshops: [['Gerhard Pohl', 'Props', 'Alois Brandis'], ['Konrad Weil', 'Master carpenter', 'Jörn Thormählen'], ['Ulrich Thamm', 'Set painter', 'Joost Brouwer']],
}

const { define } = worldOf<{ people: TheatrePerson[] }>()

export const theatre = define({
  name: 'theatre',
  seed: ({ now }) => ({
    people: Object.entries(house).flatMap(([department, members]) => members.map(([name, job, face, away]) => ({ name, job, department, face, away }))).map(({ name, job, department, face, away }, index) => ({
      id: `per-${String(index + 1).padStart(2, '0')}`, name, job, department,
      email: `${name.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll(' ', '.')}@theatre.example`,
      picture: face === undefined ? null : faceOf(face), backAt: away === undefined ? null : new Date(now + away * 86_400_000).toISOString(),
    })),
  }),
  tables: {
    people: { fields: { name: { type: 'string', search: true }, job: { type: 'string', search: true }, department: 'string', email: 'string', backAt: 'time' }, sort: ['department', 'name'] },
  },
})
