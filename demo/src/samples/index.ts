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
]

export const sampleOf = (id: string | undefined): SampleEntry | undefined => samples.find((sample) => sample.id === id)

/** The page of the site that shows all applications, below the site's base. */
export const overview = 'looks'
