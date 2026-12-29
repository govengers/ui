// A second, tiny world for the tests: a village library. It shares nothing with the starter world, so
// a piece that runs on both runs on any (world.mounted.test.ts), and it is the shortest full example
// of how a world is written: tables, reads, calls, an upload, something that happens by itself.

import { Refusal } from './query'
import { amount, flag, nonEmpty, oneOf, optional, partial } from './rules'
import { worldOf } from './world'

interface Book { id: string; title: string; shelf: string; genres: string[]; pages: number; boughtAt: string; state: BookState }
type BookState = 'here' | 'lent' | 'repair'
interface Loan { id: string; bookId: string; reader: string; since: string; back: string | null }
interface Reminder { id: string; title: string; body: string | null; route: string | null; createdAt: string; readAt: string | null }
interface Scan { id: string; name: string; size: number; status: string; url: string | null }
interface Run { id: string; kind: string; status: string; progress: number | null; progressMessage: string; cancelRequested: boolean; createdAt: string }
interface Chore { id: string; title: string; column: string; rank: number }
interface Tables { books: Book[]; loans: Loan[]; reminders: Reminder[]; scans: Scan[]; runs: Run[]; chores: Chore[]; staff: { id: string; name: string }[] }
/** A book as the reads show it: with the reader who has it. */
interface ShownBook extends Book { reader: string | null }

const { call, read, upload, define } = worldOf<Tables, { books: ShownBook }>()
const states = ['here', 'lent', 'repair'] as const
const titles = ['The Tide Tables', 'Knots and Splices', 'A Field Guide to Moss', 'Winter Bread', 'The Lighthouse Accounts', 'Birds of the Estuary', 'Notes on Rope', 'Small Engines']

export const library = define({
  name: 'library',
  user: { table: 'staff', id: 'staff-1' },
  keep: ['staff'],
  seed: ({ now }) => {
    const at = (days: number): string => new Date(now - days * 86_400_000).toISOString()
    return {
      books: titles.map((title, index) => ({ id: `book-${index + 1}`, title, shelf: index % 2 === 0 ? 'North' : 'South', genres: index < 3 ? ['craft'] : ['sea', 'craft'], pages: 120 + index * 30, boughtAt: at(400 - index * 50), state: index === 1 ? 'lent' : 'here' })),
      loans: [{ id: 'loan-1', bookId: 'book-2', reader: 'Hedda Ekman', since: at(3), back: null }],
      reminders: [{ id: 'rem-1', title: 'Knots and Splices is due on Friday', body: null, route: '/books/book-2', createdAt: at(0.1), readAt: null }, { id: 'rem-2', title: 'The scanner is back', body: null, route: null, createdAt: at(2), readAt: at(1) }],
      scans: [{ id: 'scan-1', name: 'cover-moss.png', size: 48_211, status: 'ready', url: null }],
      runs: [{ id: 'run-1', kind: 'inventory', status: 'running', progress: 25, progressMessage: 'shelf 2 of 8', cancelRequested: false, createdAt: at(0.01) }],
      chores: ['Dust the north shelf', 'Mend the map drawer', 'Order book tape'].map((title, index) => ({ id: `chore-${index + 1}`, title, column: 'todo', rank: (index + 1) * 1024 })),
      staff: [{ id: 'staff-1', name: 'Solveig Berg' }, { id: 'staff-2', name: 'Owen Hargreave' }],
    }
  },
  tables: {
    books: {
      fields: { title: { type: 'string', search: true }, shelf: 'string', genres: 'stringArray', pages: 'int', boughtAt: 'time', state: { type: 'enum', enum: states }, reader: 'string' },
      sort: ['title'],
      facets: ['shelf', 'state', 'genres'],
      show: ({ tables }) => (book) => ({ ...book, reader: tables.loans.find((loan) => loan.bookId === book.id && loan.back === null)?.reader ?? null }),
      presence: ({ tables }) => tables.staff.slice(1).map(({ id, name }) => ({ id, display: name })),
    },
    reminders: { fields: { title: { type: 'string', search: true }, createdAt: 'time', readAt: 'time' }, sort: ['-createdAt'] },
    scans: { fields: { name: 'string', status: 'string' }, sort: ['name'] },
    runs: { fields: { kind: 'string', status: 'string', createdAt: 'time' }, sort: ['-createdAt'] },
    chores: { fields: { title: 'string', column: 'string', rank: 'float' }, sort: ['rank'], maximum: 500 },
  },
  reads: {
    /** The table itself, not a copy: it changes where it is. */
    lent: read(({ tables }) => tables.loans),
    unread: read(({ tables }) => ({ unread: tables.reminders.filter((reminder) => reminder.readAt === null).length })),
    pagesOn: read(({ tables }, { shelf }: { shelf?: string }) => ({ pages: tables.books.filter((book) => shelf === undefined || book.shelf === shelf).reduce((sum, book) => sum + book.pages, 0) })),
  },
  calls: {
    updateBook: call({
      upserts: 'books',
      body: partial({ title: nonEmpty, shelf: oneOf(['North', 'South']), pages: amount }),
      run(context, { id }: { id: string }, body) {
        context.get('books', id)
        context.update('books', id, body as Partial<Book>)
        return context.shown('books', id)
      },
    }),
    /** Two tables at once, and a reminder that comes by itself; undo takes all three back. */
    lend: call({
      body: { reader: nonEmpty, remind: optional(flag) },
      run(context, { id }: { id: string }, { reader, remind = false }) {
        const { title, state } = context.get('books', id)
        context.update('books', id, { state: 'lent' })
        context.insert('loans', { id: context.id(), bookId: id, reader, since: context.now(), back: null })
        if (state !== 'here') throw new Refusal('conflict') // late on purpose: the test sees that nothing of it stays
        if (remind) context.after(60_000, () => context.insert('reminders', { id: context.id(), title: `${reader} has ${title}`, body: null, route: null, createdAt: context.now(), readAt: null }))
        return context.shown('books', id)
      },
    }),
    moveChore: call({ upserts: 'chores', body: { column: nonEmpty, rank: amount }, run: (context, { id }: { id: string }, body) => context.update('chores', id, body) ?? context.get('chores', id) }),
    markRead: call({ upserts: 'reminders', run: (context, { id }: { id: string }) => context.update('reminders', id, { readAt: context.now() }) ?? context.get('reminders', id) }),
    markAllRead: call({
      run(context) {
        for (const { id } of context.tables.reminders.filter((reminder) => reminder.readAt === null)) context.update('reminders', id, { readAt: context.now() })
      },
    }),
    stopRun: call({ upserts: 'runs', run: (context, { id }: { id: string }) => context.update('runs', id, { status: 'cancelled' }) ?? context.get('runs', id) }),
    deleteScan: call({ removes: 'scans', run: (context, { id }: { id: string }) => void context.remove('scans', id) }),
  },
  uploads: {
    scan: upload({
      contentTypes: ['image/png'],
      maximum: 1000,
      run: (context, _: { name?: string }, { type: _type, ...file }) => context.insert('scans', { id: context.id(), ...file, status: 'ready' }),
    }),
  },
  tick: (context) => void context.insert('reminders', { id: context.id(), title: 'A reader asks for "Winter Bread"', body: null, route: '/books/book-4', createdAt: context.now(), readAt: null }),
})

export const { live, calls, uploads } = library
