// The data of the application until it has a server: tables with their first rows, what a list may
// filter, sort and search, and the calls that change them. A change reaches every open list at
// once, as from a real server. A reload starts again with these rows.
//
// A new kind of record is an interface, a line in Tables, its rows in `seed`, its fields in
// `tables`, its calls in `calls`. The files table shows each of these once.
// More: https://govengers.github.io/ui/patterns/working-without-a-backend.md
import { feedbackCalls, feedbackTable, seedFeedback, type Feedback, type StoredFeedback } from './feedback'
import { worldOf } from './world'

export type * from './feedback'

export interface User { id: string; name: string; email: string }
export interface StoredFile { id: string; name: string; size: number; type: string; status: 'ready' | 'scanning'; url: string | null; addedAt: string }

interface Tables { users: User[]; files: StoredFile[]; feedback: StoredFeedback[] }

const { call, read, upload, define } = worldOf<Tables, { feedback: Feedback }>()

export const world = define({
  name: 'app',
  user: { table: 'users', id: 'user-1' },
  keep: ['users'],
  seed: ({ now }) => {
    const daysAgo = (days: number): string => new Date(now - days * 86_400_000).toISOString()
    const users: User[] = [
      { id: 'user-1', name: 'Mirela Vuković', email: 'mirela@example.com' },
      { id: 'user-2', name: 'Bo Lindqvist', email: 'bo@example.com' },
    ]
    return {
      users,
      files: [
        { id: 'file-1', name: 'Frame agreement 2026.pdf', size: 284_412, type: 'application/pdf', status: 'ready', url: null, addedAt: daysAgo(6) },
      ],
      feedback: seedFeedback(now, users),
    }
  },
  tables: {
    users: { fields: { name: { type: 'string', search: true }, email: 'string' }, sort: ['name'] },
    files: { fields: { name: { type: 'string', search: true }, size: 'int', status: { type: 'enum', enum: ['ready', 'scanning'] }, addedAt: 'time' }, sort: ['-addedAt'] },
    feedback: feedbackTable,
  },
  reads: {
    /** Who is signed in. */
    me: read(({ get, user }) => get('users', user)),
  },
  calls: {
    ...feedbackCalls,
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
