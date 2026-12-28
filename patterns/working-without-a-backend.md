---
name: Working without a backend
tier: pattern
line: Clickable data in the browser until there is a server, then one file changes and no page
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

`node copy.mjs start <look>` sets this up. In a project that has none yet, `node copy.mjs mock-server` writes
`src/mock/` and the two files of `src/api/` that livewire's generator would write; `api.ts`, `pair.ts` and `data.ts`
are then taken from `r/project-prototype.json`.

| File | What | Yours? |
|------|------|--------|
| `src/mock/data.ts` | rows, fields, reads, calls, uploads | yes, this is the one you write |
| `src/api/api.ts` | `live`, `calls`, `uploads`, `downloads` and the types, from `data.ts` | only its two lines |
| `src/api/pair.ts` | the connection `main.ts` gives to the pages | no |
| `src/mock/engine.ts` and beside it, `src/api/runtime.ts`, `vue.ts` | the server and livewire's client | no, do not read them either |

## A kind of record

Four places in `data.ts`. This is all that `ListPage --as supplier,suppliers` asks for:

```ts
import { email, nonEmpty, oneOf, type Body } from './rules'
import { worldOf, type Filter } from './world'

// 1. The record, and what the pages see of it: with the name behind an id.
const supplierStates = ['active', 'onHold'] as const
export type SupplierStatus = (typeof supplierStates)[number]
interface StoredSupplier { id: string; name: string; email: string; status: SupplierStatus; ownerId: string; spend: number; createdAt: string }
export interface Supplier extends StoredSupplier { owner: string }
export type SuppliersFilter = Filter<Supplier>
const newSupplier = { name: nonEmpty, email, status: oneOf(supplierStates) }
export type CreateSupplier = Body<typeof newSupplier>

interface Tables { people: { id: string; name: string }[]; suppliers: StoredSupplier[] }
// The second type names the tables that show more than they store.
const { call, read, define } = worldOf<Tables, { suppliers: Supplier }>()

export const world = define({
  name: 'app',
  user: { table: 'people', id: 'person-1' },
  keep: ['people'],
  // 2. The first rows, the same after every reload. Dates count back from `now`.
  seed: ({ now }) => ({
    people: [{ id: 'person-1', name: 'Mirela Vuković' }],
    suppliers: [
      { id: 'supplier-1', name: 'Papierhandel Söllner', email: 'order@soellner.example', status: 'active', ownerId: 'person-1', spend: 18_240.55, createdAt: new Date(now - 90 * 86_400_000).toISOString() },
    ],
  }),
  tables: {
    people: { fields: { name: { type: 'string', search: true } }, sort: ['name'] },
    // 3. What a list may filter, sort and search by, and how a row gets what it does not store.
    suppliers: {
      fields: { name: { type: 'string', search: true }, email: 'string', status: { type: 'enum', enum: supplierStates }, owner: 'string', spend: 'float', createdAt: 'time' },
      sort: ['-createdAt'],
      show: ({ tables }) => supplier => ({ ...supplier, owner: tables.people.find(person => person.id === supplier.ownerId)?.name ?? '' }),
    },
  },
  reads: {
    // A sum belongs to the server: a page never adds up a list, it sees one page of it.
    spend: read(({ tables }) => ({ total: tables.suppliers.reduce((sum, { spend }) => sum + spend, 0) })),
  },
  // 4. What changes it. The body is checked by its rules; a broken one comes back at its field.
  calls: {
    createSupplier: call({
      upserts: 'suppliers', body: newSupplier,
      run: (context, _: object, body) => {
        const { id } = context.insert('suppliers', { id: context.id(), ...body, ownerId: context.user, spend: 0, createdAt: context.now() })
        return context.shown('suppliers', id)
      },
    }),
    deleteSupplier: call({ removes: 'suppliers', run: (context, { id }: { id: string }) => void context.remove('suppliers', id) }),
  },
})

export const { live, calls, uploads, downloads } = world
```

Each table gives five reads and a download by itself: `live.suppliers` (the list), `live['suppliers.item']` (one, by
`{ id }`), `live['suppliers.distinct']` (values with their counts, for facets and tabs), `live['suppliers.facets']` when it
names `facets`, `live['suppliers.presence']` when it names `presence`, and `downloads.suppliers`.

- Field types: `string`, `text`, `int`, `float`, `bool`, `time`, `enum` (with its values), `stringArray`. `{ type, search: true }`
  joins the search; `filter: false` and `sort: false` take a field out of them.
- Rules: `nonEmpty`, `text`, `email`, `amount`, `count`, `finite`, `flag`, `time`, `stringList`, `oneOf([...])`, `nullable(rule)`,
  `optional(rule)`, `listOf({...})`, and `partial({...})` for an update.
- Refuse with `throw new Refusal('conflict')` from `./query`. What a call changed before that is taken back.
- `context.after(ms, run)` for what happens later by itself: a file that is scanned, a colleague who answers.
- `upload({ contentTypes, maximum, run })` beside the calls; the starting `data.ts` has one.

## Rows somebody can believe

Twenty to sixty per table, so that paging and filters have something to do. Names, places and amounts of the trade, no
"Test 1", no round numbers everywhere; one very long name, one empty optional field, one large amount. The numbers add
up: the lines to the total, the totals to the start page. States fit their dates: what is overdue has a due date in the past.

## When the server comes

livewire's generator writes `src/api/api.ts`, `runtime.ts` and `vue.ts` with the same names. Delete `src/mock/` and
`src/api/pair.ts`, and take `main.ts`, `App.vue`, `session.ts` and `router.ts` from `r/project-livewire.json` for the
sign-in. Another kind of server: keep the primitives, which take plain props ([Table](../ui/Table/Table.md),
[Pagination](../ui/Pagination/Pagination.md)), and send calls through [submit](../ui/submit.md).
