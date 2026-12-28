// The data of the application until it has a server: tables with their first rows, what a list may
// filter, sort and search, and the calls that change them. A change reaches every open list at
// once, as from a real server. A reload starts again with these rows.
//
// A new kind of record is an interface, a line in Tables, its rows in `seed`, its fields in
// `tables`, its calls in `calls`. The files table shows each of these once.
// More: https://govengers.github.io/ui/patterns/working-without-a-backend.md
import { worldOf } from './world'

export interface Person { id: string; name: string; email: string }
export interface StoredFile { id: string; name: string; size: number; type: string; status: 'ready' | 'scanning'; url: string | null; addedAt: string }

interface Tables { people: Person[]; files: StoredFile[] }

const { call, read, upload, define } = worldOf<Tables>()

export const world = define({
  name: 'app',
  user: { table: 'people', id: 'person-1' },
  keep: ['people'],
  seed: ({ now }) => {
    const daysAgo = (days: number): string => new Date(now - days * 86_400_000).toISOString()
    return {
      people: [
        { id: 'person-1', name: 'Mirela Vuković', email: 'mirela@example.com' },
        { id: 'person-2', name: 'Bo Lindqvist', email: 'bo@example.com' },
      ],
      files: [
        { id: 'file-1', name: 'Frame agreement 2026.pdf', size: 284_412, type: 'application/pdf', status: 'ready', url: null, addedAt: daysAgo(6) },
      ],
    }
  },
  tables: {
    people: { fields: { name: { type: 'string', search: true }, email: 'string' }, sort: ['name'] },
    files: { fields: { name: { type: 'string', search: true }, size: 'int', status: { type: 'enum', enum: ['ready', 'scanning'] }, addedAt: 'time' }, sort: ['-addedAt'] },
  },
  reads: {
    /** Who is signed in. */
    me: read(({ get, user }) => get('people', user)),
  },
  calls: {
    deleteFile: call({ removes: 'files', run: ({ remove }, { id }: { id: string }) => void remove('files', id) }),
  },
  uploads: {
    uploadFile: upload({
      contentTypes: ['application/pdf', 'image/png', 'image/jpeg'],
      run: (context, _: { name?: string }, file) => context.insert('files', { id: context.id(), ...file, status: 'ready', addedAt: context.now() }),
    }),
  },
})

export const { live, calls, uploads, downloads } = world
