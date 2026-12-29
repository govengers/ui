---
name: Working without a backend
tier: pattern
line: Clickable data in the browser until there is a livewire server; when it comes, no page changes
intent: [mock data, prototype, fake server, sample data, no backend yet, demo data, stub api, seed data, api.ts, first version]
uses: [SearchTable, FileUpload, ListPage, DetailPage, submit]
livewire: true
status: ready
---

# Working without a backend

Pages read `live.*` and call `calls.*` from `@/api/api`. Behind that file stands either a
[livewire](https://github.com/govengers/livewire) server, which writes it, or a server that runs in the browser over
rows you write yourself. Pages cannot tell the two apart: lists filter, sort, search and page, a change shows in every
open list at once, a refusal comes back with its field errors. So a product can be built and clicked through before its
backend exists, and nothing of it is thrown away.

`node copy.mjs start <look>` sets this up. In an app that is there already, `node copy.mjs mock-server` writes the same
files, and [Adding pieces to an app that exists](adding-to-an-app-that-exists.md) has the lines for `main.ts`.

| File | What | Yours? |
|------|------|--------|
| `src/mock/data.ts` | rows, fields, reads, calls, uploads | yes, this is the one you write |
| `src/api/api.ts`, `types.ts`, `filters.ts` | `live`, `calls`, `uploads`, `downloads`; the records; the filters. Of `data.ts` they pass on these four and its types, no other constant (TS1362): the list of the states stands beside the page, `const states: readonly ClientStatus[] = [...]` | no |
| `src/api/pair.ts` | the connection `main.ts` gives to the pages | no |
| `src/mock/engine.ts` and beside it, `src/api/runtime.ts`, `vue.ts` | the server and livewire's client | no, do not read them either |

## A kind of record

Four places in `data.ts`. With this in it, `node copy.mjs ListPage --as client,clients` type-checks and runs as copied, once its
route stands in `src/router.ts` and `hasDetail = false` in `clients.list.ts`: a client has no page of its own yet. For other records,
the fields change here and in the copied page:

```ts
import { feedbackCalls, feedbackTable, seedFeedback, type Feedback, type StoredFeedback } from './feedback'
import { email, nonEmpty, oneOf, optional, partial, stringList, text, type Body } from './rules'
import { worldOf, type Filter } from './world'

export type * from './feedback'

export interface User { id: string; name: string; email: string }

// 1. The record as it is stored, and as the pages see it: with what other rows say about it.
const clientStates = ['active', 'onHold', 'churned'] as const
export type ClientStatus = (typeof clientStates)[number]
interface StoredClient { id: string; name: string; contact: string; phone: string; email: string; city: string; country: string; status: ClientStatus; tags: string[]; note: string; reason: string; owner: string; createdAt: string }
export interface Client extends StoredClient { revenue: number; waiting: number; overdue: number; late: boolean; lateDays: number; lastOrderAt: string | null; activeAt: string }
export type ClientsFilter = Filter<Client>
const newClient = { name: nonEmpty, email, country: nonEmpty, status: oneOf(clientStates), contact: optional(text), phone: optional(text), city: optional(text), tags: optional(stringList), note: optional(text), reason: optional(text), owner: optional(nonEmpty) }
export type CreateClient = Body<typeof newClient>

interface Tables { users: User[]; feedback: StoredFeedback[]; clients: StoredClient[]; invoices: { id: string; clientId: string; net: number; at: string; due: string; paid: boolean }[] }
const ago = (now: number, days: number): string => new Date(now - days * 86_400_000).toISOString()
// The second type names the tables that show more than they store.
const { call, read, define } = worldOf<Tables, { clients: Client; feedback: Feedback }>()

export const world = define({
  name: 'app',
  user: { table: 'users', id: 'user-1' },
  keep: ['users'],
  // 2. The first rows, the same after every reload. Dates count back from `now`.
  seed: ({ now }) => ({
    users: [{ id: 'user-1', name: 'Mirela Vuković', email: 'mirela@example.com' }],
    feedback: seedFeedback(now, [{ id: 'user-1' }]),
    clients: [
      { id: 'client-1', name: 'Papierhandel Söllner', contact: 'Jette Söllner', phone: '+49 30 23125 014', email: 'post@soellner.example', city: 'Kassel', country: 'DE', status: 'active', tags: ['partner'], note: '', reason: '', owner: 'user-1', createdAt: ago(now, 90) },
    ],
    invoices: [
      { id: 'invoice-1', clientId: 'client-1', net: 18_240.55, at: ago(now, 40), due: ago(now, 26), paid: true },
      { id: 'invoice-2', clientId: 'client-1', net: 960, at: ago(now, 4), due: ago(now, -10), paid: false },
    ],
  }),
  tables: {
    users: { fields: { name: { type: 'string', search: true }, email: 'string' }, sort: ['name'] },
    feedback: feedbackTable,
    // 3. What a list may filter, sort and search by, and how a row gets what it does not store.
    clients: {
      fields: {
        name: { type: 'string', search: true }, contact: { type: 'string', search: true }, email: { type: 'string', search: true }, city: { type: 'string', search: true }, country: 'string', status: { type: 'enum', enum: clientStates },
        tags: 'stringArray', owner: 'string', revenue: 'float', waiting: 'float', overdue: 'float', late: 'bool', lastOrderAt: 'time', activeAt: 'time', createdAt: 'time',
      },
      sort: ['-activeAt'],
      show: ({ tables, now }) => client => {
        const own = tables.invoices.filter(({ clientId }) => clientId === client.id)
        const sum = (paid: boolean) => own.reduce((total, invoice) => (invoice.paid === paid ? total + invoice.net : total), 0)
        const past = own.filter(({ paid, due }) => !paid && due < now())
        const overdue = past.reduce((total, { net }) => total + net, 0)
        const lateDays = Math.max(0, ...past.map(({ due }) => Math.ceil((Date.parse(now()) - Date.parse(due)) / 86_400_000)))
        const lastOrderAt = own.map(({ at }) => at).sort().at(-1) ?? null
        return { ...client, revenue: sum(true), waiting: sum(false), overdue, late: past.length > 0, lateDays, lastOrderAt, activeAt: lastOrderAt ?? client.createdAt }
      },
    },
  },
  reads: {
    me: read(({ get, user }) => get('users', user)),
    // A sum belongs to the server: a page never adds up a list, it sees one page of it. This is the list's foot.
    clientsSum: read((context, parameters: { filter?: ClientsFilter; filterId?: string }) => {
      const found = context.matching('clients', parameters)
      const all = (of: (client: Client) => number) => found.reduce((sum, client) => sum + Math.round(of(client) * 100), 0) / 100
      return { clients: found.length, waiting: all(({ waiting }) => waiting), revenue: all(({ revenue }) => revenue) }
    }),
  },
  // 4. What changes it. The body is checked by its rules; a broken one comes back at its field.
  calls: {
    ...feedbackCalls,
    createClient: call({
      upserts: 'clients', body: newClient,
      run: (context, _: object, body) => context.shown('clients', context.insert('clients', { id: context.id(), contact: '', phone: '', city: '', tags: [], note: '', reason: '', owner: context.user, ...body, createdAt: context.now() }).id),
    }),
    updateClient: call({
      upserts: 'clients', body: partial(newClient),
      run: (context, { id }: { id: string }, body) => {
        context.get('clients', id) // refuses when it is gone
        context.update('clients', id, body)
        return context.shown('clients', id)
      },
    }),
    deleteClient: call({ removes: 'clients', run: (context, { id }: { id: string }) => void context.remove('clients', id) }),
  },
})

export const { live, calls, uploads, downloads } = world
```

`me` belongs to the frame, `users` to every page that shows a person, and the five places that say `feedback` to the log every project has: keep them all.

Each table gives five reads and a download by itself: `live.clients` (the list), `live['clients.item']` (one, by
`{ id }`), `live['clients.distinct']` (values with their counts, for facets and tabs), `live['clients.facets']` when it
names `facets`, `live['clients.presence']` when it names `presence`, and `downloads.clients`.

- Field types: `string`, `text`, `int`, `float`, `bool`, `time`, `enum` (with its values), `stringArray`. `{ type, search: true }`
  joins the search; `filter: false` and `sort: false` take a field out of them.
- Rules: `nonEmpty`, `text`, `email`, `amount`, `count`, `finite`, `flag`, `time`, `stringList`, `oneOf([...])`, `nullable(rule)`,
  `optional(rule)`, `listOf({...})`, and `partial({...})` for an update.
- Refuse with `throw new Refusal('conflict')` from `./query`. What a call changed before that is taken back.
- The way back comes by itself: a call that changed rows answers `{ undo }` with what else it answers, and `calls.undo` takes that. It is what
  `undo` of a `change` hands back ([undo](../ui/undo.md)).
- `context.after(ms, run)` for what happens later by itself: a file that is scanned, a colleague who answers.
- `upload({ contentTypes, maximum, run })` beside the calls; the starting `data.ts` has one.

## Rows somebody can believe

Twenty to sixty per table, so that paging and filters have something to do. Names, places and amounts of the trade, no
"Test 1", no round numbers everywhere; one very long name, one empty optional field, one large amount. The numbers add
up: the lines to the total, the totals to the start page. States fit their dates: what is overdue has a due date in the past.

## Seeing every state

The server in the browser can be told to fail, to wait or to have nothing. While `bun run dev` runs, in the console of the page:

```js
(await import('/src/api/pair.ts')).server.show('error')
```

Then open the page again from the navigation: a view that is open keeps what it has. `loading` never answers, `slow` takes two and a half
seconds, `error` fails every read, `empty` has no rows but those in `keep`, `refuse` turns down every change, `offline` cuts the
connection: an open view keeps what it has, a new one waits, and a `ConnectionBanner` says so where the frame has one (here it has none).
`normal` answers again; what you have changed meanwhile stays changed. A reload is the start.

## When the server comes

livewire's generator writes `api.ts`, `types.ts`, `filters.ts`, `runtime.ts` and `vue.ts` into `src/api/`. A page finds everything
where it was when the server declares its reads, calls and types under the names in `data.ts` (`invoices`, `createInvoice`,
`Invoice`): `bun run check` names what is missing. `undo` is one of the calls: the server notes what a call has changed, answers a
token for it and puts those rows back. One that does not do that has the opposite call in the place of `calls.undo`. Then `node copy.mjs start <look> --livewire --name "<Product>"` in the same folder brings
the frame with the sign-in and all it needs. What is yours stays; `main.ts`, `App.vue` and `router.ts` of the frame lie beside yours as
`.new`: take them over, keep your routes and your navigation. Then `src/mock/` and `src/api/pair.ts` can go. Another kind of server: keep the primitives, which take plain props ([Table](../ui/Table/Table.md),
[Pagination](../ui/Pagination/Pagination.md)), and send calls through [submit](../ui/submit.md).
