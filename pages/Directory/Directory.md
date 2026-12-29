---
name: Directory
tier: page
group: Pages
line: People and places by face, picture and letter, with a search and tabs
intent: [card grid, gallery, people list, contact cards, directory, address book, phone book, customers as cards, member list, team page, staff list, alphabetical list]
uses: [Page, PageHeader, Avatar, Badge, Banner, Button, Dialog, EmptyState, Field, Icon, Input, Kbd, Pagination, RangePicker, Select, Skeleton, Tabs, Toast, address, agent, dates, format, now, submit, way, failure]
livewire: true
status: ready
laws: [law-of-similarity, law-of-common-region, chunking, fittss-law]
---

# Directory

A page for finding somebody one knows by face or by the look of the place. Every record is a card with its picture,
name, town and the person to ask for. The cards run through the alphabet without a gap: the first one of each letter has
the letter cut into its corner. The search and the way to every letter stay in reach; on a phone the cards are rows.

## When to use it

- People come for one record and know its face, its building or the first letter: customers, members, colleagues, houses.
- A picture exists for most of them, or will.

## Use something else when

- Records are compared, sorted, filtered or changed many at once: [ListPage](../ListPage/ListPage.md).
- The list stands inside another page: [ItemList](../../ui/ItemList/ItemList.md).
- One person is picked for a field: [Combobox](../../ui/Combobox/Combobox.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `customers.directory.ts`, `directory.ts`, `messages.ts` | always | the one file per entity, its types, the words |
| `Directory.vue`, `NewCustomer.vue`, `actions.ts` | to use it: skim; to change it: read | search, tabs, pages, the dialog |
| `DirectoryEntry.vue`, `DirectoryLetters.vue` | to change the card or the way to the letters | one record; the marked letter |
| the cards of `PageHeader`, `Tabs`, `EmptyState`, `address`, `way` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Directory.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | What |
|------|------|---------|------|
| `of` | `DirectoryOf` | `customers` | what it lists; read once |

## The definition

`directoryOf({ ... })` in `customers.directory.ts` says everything about one kind of record:

| Key | What |
|-----|------|
| `page` | `data-page`, and the place of the texts in `messages.ts` |
| `list`, `sort` | the live list, and its order, which is the order of the groups |
| `way` | the name the list goes by, `customers`: the page of a record leads back to the tab and the search one came from, and on to the next one ([way](../../ui/way.md)) |
| `groupOf` | the head a record stands under: `letterOf(name)`, or a word like its department |
| `views` | the tabs: `{ field, values, label, counts }`, `counts` being the list's `distinct` read; without it there are none |
| `added` | the field with the day a record was added: a link may then ask for a period of it. Without it the address has no such filter |
| `tagged` | the list of words a record carries: a link may then ask for one of them, `?tags=priority`, as the tags on the page of a record do |
| `shape` | `place`: wide pictures. `face`: square ones, more in a row |
| `entry` | the record as an `Entry`: `{ name, to, line, picture, person, email, sign }` |
| `create` | `{ action, dialog }`: a component with `v-model` and the event `created(record)`, what the call answered; without it there is no button |

Heads of one letter are cut into the first card and the cards run on. Words stand over cards of their own.

`sign` is for what somebody has to see before the call: on hold, a payment that is late. With `to` it leads to what it
speaks of. In the tab that says the same the next thing worth knowing has its place: a customer on hold who owes something.
`email` is the mailbox of the record: the button says its address and never that it writes to `person`, who is only whom to ask for.

## Address

`?tab=onHold&search=kran&page=2`. The search goes there 200 ms after the last key and replaces its own entry.

With `added: 'createdAt'` also `?createdAt=thisMonth`, or any other period [RangePicker](../../ui/blocks/RangePicker/RangePicker.md)
writes: the way here from "5 new customers" on a start page. There is no control for it; a Badge beside the search names the
period or the word, and its cross brings everybody back. The tabs count within it, and `today` or `thisMonth` goes on with the day while the page stands open.

## States

| State | Shown |
|-------|-------|
| loading | the shapes of ten cards, or of rows |
| failure | "did not load" with Retry; when cards are there already, a Banner over them |
| stale | the cards before stay (`aria-busy`). After a change of the tab each of them says its status until those of the new tab are there |
| nobody yet | what the first one needs and the button for it; no search and no tabs. Only the answer to no question at all says so: while a search is taken back, the field and the words before stay |
| nothing found | the search and the tab in words, and the button that clears both and says so |
| found | "5 results", "No results" for a screen reader: the cards change under the field that has the focus |
| one found | Enter in the search opens it, and the line beside it says so |
| no picture, or one that did not come | the initials on a ground of their own, the same one as on an Avatar |
| more than 100 | pages of a hundred, or of as many as the server gives; the letters are those of the page, and a new page is read from its first card on |
| a page past the last one | the last one, also in the address |

## Keys

| Keys | What |
|------|------|
| `Tab` | the tabs, the search, the letters (one stop), then name and mail of every card |
| `ArrowLeft`, `ArrowRight`, `Home`, `End` | from letter to letter; Enter goes there and takes the focus along |
| `Enter` in the search | opens the one that is left of all pages, also when the answer comes a moment later; not when the field was left meanwhile, nor for the word of an input method |

## Motion

A new card shines once in the colour of a selection; the page goes to it without a glide. One that belongs on another page, or
that the search or the tab hides, is told of in a Toast with the way to it; what was asked for stays. Cards stay put under the pointer.

## Agent

`data-page="customers.directory"`. `actions.ts` declares `createCustomer`; the button and the dialog's submit carry it as
`data-action`. The search field is `search`, every card has its record as `data-id`, its name is the link.

## When copying

1. `node copy.mjs Directory --as member,members` writes it to `src/pages/Members/`, renamed.
2. In `members.directory.ts` the read, the tabs, what stands on the card and the routes behind `to`.
3. Serve `picture` as an address of a picture cut to 16 by 10 (`place`) or to a square (`face`), 440 pixels wide. An original of
   4 MB on each of ninety cards is what makes such a page slow.
4. In `NewMember.vue` the fields; keep `created`.
5. `messages.ts`: only the English word is renamed. The sentences and the German texts are a customer's still.
6. Route: `{ path: '/members', name: 'members.directory', component: () => import('./pages/Members/Directory.vue'), meta: { page:
   'members.directory', title: 'Members', intent: 'Find somebody by face or name' } }`, and the area in `nav` of `src/App.vue`.

## Gotchas

- People leave out the accents: "lumiere" has to find "Lumière". A livewire search compares letters as they are, so the demo's
  customers have a field `plain` with name, person and town folded (`fold` of `ui/listbox.ts`), which the search reads, too. In
  Postgres it is a column that every write fills with `unaccent(lower(...))`.
- Three facts on a card at most: name, place, person. Figures belong in a ListPage.
- The server sorts, the page groups by letter. Sort with a collation that reads "Ö" as O: with bytes it comes after "Z", and then
  last under O.
- With fewer than half of the pictures it is a wall of initials: take a [ListPage](../ListPage/ListPage.md) until they are there.
- Two of them on one page share `?search` and `?tab`.
