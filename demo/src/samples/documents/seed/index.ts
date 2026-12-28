// The archive on the morning of Tuesday, January 12, 2027. A document's number says when it came in:
// the few a story names have theirs, the others are spread between them in the order they arrived.
import { folders } from '../model/folders'
import { partners } from '../model/partners'
import { people } from '../model/people'
import type { Id, Tables } from '../model/types'
import { recordKey } from '../papers'
import type { Destroyed } from '../papers/destruction'
import { at, lastDay, monthName } from '../model/time'
import { serviceDay } from '../papers/refrigeration'
import { written } from './contracts'
import { desk, trashed } from './desk'
import { letters } from './letters'
import { arrivalOf, make, type Given } from './make'
import { accounts, bankStatements, inspections, monthlyInvoices, temperatureLogs } from './series'
import { activity, notes, notifications, searches, shares } from './sharing'

const idOf = (number: number): Id => `DOC-${String(number).padStart(4, '0')}`

function numbered(all: Given[]): (Given & { id: Id })[] {
  const sorted = all.map((given) => ({ given, arrived: arrivalOf(given) })).sort((left, right) => left.arrived.localeCompare(right.arrived)).map(({ given }) => given)
  const result: (Given & { id: Id })[] = []
  let low = 0
  for (let start = 0; start < sorted.length;) {
    const fixed = sorted.findIndex(({ id }, index) => index >= start && id !== undefined)
    const end = fixed < 0 ? sorted.length : fixed
    const high = fixed < 0 ? low + (end - start) + 1 : Number(sorted[fixed]!.id!.slice(4))
    if (high - low <= end - start) throw new Error(`no numbers left between ${idOf(low)} and ${idOf(high)}`)
    for (let index = start; index < end; index++) result.push({ ...sorted[index]!, id: idOf(low + Math.floor(((index - start + 1) * (high - low)) / (end - start + 1))) })
    if (fixed >= 0) result.push(sorted[fixed]! as Given & { id: Id })
    low = high
    start = end + 1
  }
  return result
}

/** What went in January 2026: the vouchers of 2017. */
function lastYearsRecord(): Given {
  const vouchers = Array.from({ length: 12 }, (_, index) => index + 1).flatMap((month): Destroyed[] => [
    { number: `B-17-${String(month * 2 - 1).padStart(3, '0')}`, title: `Service ${monthName(month)} 2017`, date: serviceDay(2017, month), rule: 'Vouchers, 8 years' },
    { number: `B-17-${String(month * 2).padStart(3, '0')}`, title: `Bank statement ${monthName(month)} 2017`, date: lastDay(2017, month), rule: 'Vouchers, 8 years' },
  ])
  return { title: 'Record of destruction, January 2026', type: 'record', folder: 'destruction', date: '2026-01-15', source: 'created', arrivedAt: at('2026-01-15 10:32'), paper: recordKey({ number: 'V-2026-01', date: '2026-01-15', by: 'Ines Kollmar', reason: 'End of the retention period on 31 December 2025', documents: vouchers }) }
}

export function seed(): Tables {
  const given = numbered([...written(), ...desk(), ...trashed(), ...monthlyInvoices(), ...bankStatements(), ...accounts(), ...letters(), ...temperatureLogs(), ...inspections(), lastYearsRecord()])
  const byPaper = new Map(given.map(({ paper, id, trashedAt }) => [trashedAt ? `trash:${paper}` : paper, id]))
  const find = (paper: string): Id => {
    const id = byPaper.get(paper)
    if (id === undefined) throw new Error(`no document with the paper ${paper}`)
    return id
  }
  const made = given.map(make)
  return {
    people: people.map((person) => ({ ...person })), partners: partners.map((partner) => ({ ...partner })), folders: folders.map((folder) => ({ ...folder })),
    documents: made.map(({ document }) => ({ ...document, fields: document.fields.map((field) => (field.value.startsWith('paper:') ? { ...field, value: find(field.value.slice(6)) } : field)) })),
    versions: made.flatMap(({ versions }) => versions),
    routes: made.flatMap(({ document, route }) => (route === undefined ? [] : [{ id: `route-${document.id}`, document: document.id, ...route }])),
    notes: notes.map((note) => ({ ...note })), shares: shares(find), searches: searches.map((search) => ({ ...search })), activity: activity.map((entry) => ({ ...entry })), notifications: notifications(find), destructions: [],
  }
}
