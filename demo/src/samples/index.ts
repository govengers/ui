// The sample applications: only what a list of them needs. The application itself is loaded when
// somebody opens it.
import type { SampleEntry } from './sample'

export const samples: readonly SampleEntry[] = [
  {
    id: 'starter',
    name: 'Starter',
    job: 'Customers and orders of a coffee roaster, put together from the page recipes of this collection.',
    look: 'neutral',
    now: '2027-01-14T09:40',
    load: () => import('./starter'),
  },
  {
    id: 'accounting',
    name: 'Strazze',
    job: 'The books of a letterpress print shop: place every line of the bank statement and file the VAT return.',
    look: 'ledger',
    density: 'compact',
    now: '2026-12-08T09:06',
    load: () => import('./accounting'),
  },
  {
    id: 'projects',
    name: 'Lathwork',
    job: 'The work of a team that builds one thing together and has a date that will not move.',
    look: 'soft',
    density: 'compact',
    now: '2027-02-10T09:12',
    load: () => import('./projects'),
  },
  {
    id: 'erp',
    name: 'Stillage',
    job: 'Keep every customer order of a workbench maker on its promised date, from the missing part to the truck.',
    look: 'signal',
    theme: 'light',
    density: 'compact',
    now: '2027-01-12T08:10',
    load: () => import('./erp'),
  },
  {
    id: 'agents',
    name: 'Tillerway',
    job: 'Answer what the agents of a ferry company need from you, watch them work, and teach them.',
    look: 'slate',
    theme: 'dark',
    now: '2026-11-19T09:42',
    load: () => import('./agents'),
  },
  {
    id: 'documents',
    name: 'Aktenried',
    job: 'The archive of a cold storage company: decide what waits on the desk, with the page in front of you.',
    look: 'paper',
    now: '2027-01-12T09:10',
    load: () => import('./documents'),
  },
  {
    id: 'chat',
    name: 'Loftbell',
    job: 'The team chat of a firm that builds museum showcases, three days before an opening.',
    look: 'harbour',
    density: 'compact',
    now: '2027-01-19T08:52',
    load: () => import('./chat'),
  },
]

export const sampleOf = (id: string | undefined): SampleEntry | undefined => samples.find((sample) => sample.id === id)

/** The page of the site that shows all applications, below the site's base. */
export const overview = 'apps'
