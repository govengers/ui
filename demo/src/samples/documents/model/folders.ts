// The filing plan. An id is the last part of a folder's address (/library/invoices-2026).
import type { Folder, Id } from './types'

const years = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, index) => to - index)
const under = (parent: Id, ...children: [id: Id, name: string][]): Folder[] => children.map(([id, name]) => ({ id, parent, name }))

export const sites = [
  { id: 'nordhafen', name: 'Nordhafen' },
  { id: 'ostertor', name: 'Ostertor' },
  { id: 'brueckenfeld', name: 'Brückenfeld' },
] as const
export type SiteId = (typeof sites)[number]['id']

export const folders: Folder[] = [
  { id: 'contracts', parent: null, name: 'Contracts' },
  ...under('contracts', ['leases', 'Leases'], ['contracts-suppliers', 'Suppliers'], ['contracts-customers', 'Customers'], ['offers', 'Offers']),
  { id: 'finance', parent: null, name: 'Finance' },
  ...under('finance', ['invoices', 'Supplier invoices'], ['bank', 'Bank statements'], ['accounts', 'Annual accounts']),
  ...under('invoices', ...years(2018, 2027).map((year): [Id, string] => [`invoices-${year}`, String(year)])),
  { id: 'letters', parent: null, name: 'Letters' },
  ...under('letters', ...years(2020, 2026).map((year): [Id, string] => [`letters-${year}`, String(year)])),
  { id: 'sites', parent: null, name: 'Sites' },
  ...under('sites', ...sites.map(({ id, name }): [Id, string] => [id, name])),
  { id: 'safety', parent: null, name: 'Safety' },
  ...under('safety', ['data-sheets', 'Data sheets'], ['instructions', 'Instructions']),
  { id: 'insurance', parent: null, name: 'Insurance' },
  { id: 'destruction', parent: null, name: 'Destruction records' },
  { id: 'management', parent: null, name: 'Management', restrictedTo: ['marta'] },
]

/** From the top down to the folder itself. */
export function pathOf(all: readonly Folder[], id: Id | null): Folder[] {
  const path: Folder[] = []
  for (let at = id; at !== null;) {
    const folder = all.find((candidate) => candidate.id === at)
    if (folder === undefined) break
    path.unshift(folder)
    at = folder.parent
  }
  return path
}
/** "Sites / Nordhafen": a line never begins with the slash. */
export const pathText = (all: readonly Folder[], id: Id | null): string => pathOf(all, id).map(({ name }) => name).join('\u00a0/ ')

/** The folder and everything below it. */
export function below(all: readonly Folder[], id: Id): Set<Id> {
  const found = new Set([id])
  // A child may stand before its parent once folders were made by hand: go round until nothing is added.
  for (let size = 0; size !== found.size;) {
    size = found.size
    for (const folder of all) if (folder.parent !== null && found.has(folder.parent)) found.add(folder.id)
  }
  return found
}
export const mayOpen = (all: readonly Folder[], id: Id | null, person: Id): boolean => pathOf(all, id).every(({ restrictedTo }) => restrictedTo === undefined || restrictedTo.includes(person))
