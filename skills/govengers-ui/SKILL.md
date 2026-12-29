---
name: govengers-ui
description: Build or change the interface of a Vue 3 business application with govengers/ui, components, blocks and whole pages that are copied into the project. Use to set up a frontend in one of eight looks, to add a piece (table, file upload, dialog, chart, board, chat), to build a page (list, record, settings, dashboard, sign-in), to give a prototype clickable data without a backend, or to check pages against its rules. Not for React, not for marketing pages.
---

# govengers/ui

Source in TypeScript for Vue 3.5.44 or later that is copied into a project and belongs to it from then on. No package, no Tailwind, no
component library beside it. How things look comes only from CSS custom properties `--ui-*`; a project keeps one look.

**The project has `docs/ui/workbooks/` already:** read its `AGENTS.md` and follow the workbook it names for the task (`copy-piece`,
`build-page`, `review-ui`, `work-through-feedback` for what somebody spoke into the application, `design-direction` for another look) instead of this page.

Everything stands under https://govengers.github.io/ui/ as plain files:

| Read | For |
|------|-----|
| `llms.txt` | every piece in one line, by group |
| `not-here.md` | what to take for what is not there: a map, a carousel, a colour picker |
| `ui/<Name>.md`, `ui/blocks/<Name>.md`, `pages/<Name>.md` | one piece: when to take it, an example, props, slots, events, gotchas |
| `patterns/<name>.md` | one task: `building-a-list-page`, `building-a-form`, `showing-live-data`, `working-without-a-backend`, `adding-to-an-app-that-exists`, `showing-figures` |
| `looks.md`, `looks/<look>.md` | which look for whom; what goes with one |
| `apps.md`, `apps/<name>.md` | whole sample applications: the pieces behind every view, the source |

**One command copies.** Fetch it once into the project's folder and run it with [Bun](https://bun.sh):

```sh
curl -fsSO https://govengers.github.io/ui/copy.ts
bun copy.ts --help
```

It writes files with their folders and keeps the list `src/ui/INDEX.md`. What you or somebody else wrote stays: to `tokens.css`,
`messages.ts` and `package.json` it only adds what is missing. It prints what is left to do: do that; `--dry` prints it and writes nothing.
It is one readable TypeScript file without dependencies.

Where no command can be run, `r/<Name>.json` has a piece as data: write the files of every item in `meta.order`, the last one is the
piece itself, to `files[].target` with `~/` read as the project's folder, fetch what `meta.assets` names (the letters of a look) to its `target`,
and install the `dependencies` of all of them. A file that imports from `@/api/` needs the live client: the server's generator writes it, or take
`r/mock-server.json` as well. Then "The alias" and "The entry file" in `patterns/adding-to-an-app-that-exists.md`. A whole
project is begun by the command only, its files have gaps that `start` fills in.

## Set a project up

1. The look: the person named one, else read `looks.md` and take the row whose "For" fits the people who use the product.
   Say which and why in one sentence. Do not mix looks.
2. `bun copy.ts start <look> --name "<Product>"` in the project's folder, empty or not. In a folder with files, those stay: the new
   version lies beside each as `<file>.new` to merge; `package.json`, `AGENTS.md`, `justfile` and `.gitignore` get what they lack.
3. `bun install`, `bun run dev`, look at it, then `bun run check` and `bun run lint`.
4. Fill the lines in angle brackets in `DESIGN.md`. It is the contract every later page is built against.

The frame (`src/App.vue`) has the areas in `nav`, the most used first, and the person in `account`. The data lives in
`src/mock/data.ts` until there is a server. A govengers/livewire server that can write `src/api/` now, with sign-in: `start <look>
--livewire`; nothing of that project compiles before its generator ran. Later is no loss: the end of
`patterns/working-without-a-backend.md` has the way from the one to the other.

## Add a piece

To an app with its own styles that wants only this one: `patterns/adding-to-an-app-that-exists.md` first, it has the three
places to change and leaves the page around it as it is.

1. Find it: `bun copy.ts list <word>` or `llms.txt`. Read its page; check "Use something else when".
2. `bun copy.ts <Name...>`. What it needs comes along; no need to read those pages unless you call them.
3. Use it as the example on its page does. Props and slots are those of the page, no others. An example may show it among other pieces:
   the command above it copies them, too. Its records and calls are those of an example; put yours in their place.
4. It works over livewire (`*`): the "Data" line under Copy on its page says where to read what to hand over, mostly a read or a call by its name
   (`live.x`, `calls.y`, `uploads.z` from `@/api/api`), sometimes nothing. Missing ones are added where the data lives: in `src/mock/data.ts`, or on the
   server, whose generator then writes `src/api/` again. Neither is there: `bun copy.ts mock-server` writes the first.

## Build a page

An app that was not begun with `start` first gets what a recipe expects of the frame: "A whole page" in `patterns/adding-to-an-app-that-exists.md`.

1. Say what the page is for, for whom, and which records it shows. Take the recipe that fits:

   | The page | Recipe |
   |----------|--------|
   | many records: find, compare, filter, act | `ListPage` |
   | records known by a face or a name | `Directory` |
   | one record: its fields, state, related lists | `DetailPage` |
   | a record with positions that is written, not only read: an invoice, an order, a repair | `DetailPage`, the smaller part of it: "When copying"; the invoice in `apps/accounting.md` |
   | the start: one leading figure / unlike tiles / one figure and what waits / what is late or stuck | `FigureDashboard` / `MosaicDashboard` / `Dashboard` / `WatchDashboard` |
   | preferences | `SettingsPage` |
   | sign-in | `LoginPage` |
   | release notes | `Changelog` |
   | what users sent as feedback, worked through | `Feedback`; a project begun with `start` has it |
   | anything else: a plan, a conversation, a document beside its fields | the view of a sample application, `apps.md` |

2. Read the recipe's page; "When copying" lists every place that is yours to change. `bun copy.ts <Recipe> --dry` writes nothing and
   names the reads and calls it takes. The three over one kind of record (`ListPage`, `DetailPage`, `Directory`) come under the name of
   yours: `--as invoice,invoices`.
3. The data first, in `src/mock/data.ts` (with a server there: name what it lacks, and wait for its client): the record's interface, its rows, its fields, its calls, the exported types.
   `patterns/working-without-a-backend.md` has one kind of record from end to end. Rows are believable and add up. `SettingsPage`: first
   decide which of its parts the product has and take the others out, then the reads and calls of those that stay. `LoginPage` has no
   data, it gets its calls as props.
4. Copy it, then work through "When copying". For `ListPage --as invoice,invoices`, in `src/pages/Invoices/`: columns, filters, views and the
   menu of a row in `invoices.list.ts` (`hasDetail = false` while an invoice has no page of its own); `messages.ts`, every language of the product; the
   cells and sums in `ListPage.vue`; the form in `NewInvoice.vue`; the examples in `FirstInvoice.vue`; the parameters in `actions.ts`.
   Take out what your records do not have; leave how it works.
5. The route in `src/router.ts` with `meta: { page: 'invoices.list', title: 'Invoices', intent: 'Find an invoice' }`. An area people go to by itself also stands in `nav` of
   `src/App.vue`; a record is reached from its list, a dashboard takes the place of `pages/Home` at `/` and keeps the route's name `home`,
   a sign-in is `public: true` and stands outside the frame.
6. Every state: loading is a skeleton in the shape of the result. A failed read never looks empty: with nothing there yet an `EmptyState` with
   `kind="failed"` and Retry, over rows that are there a `Banner` with Retry (`forbidden` and `not_found` say so without Retry and lead back). Empty says
   what will stand here and gives one action, a filter without result offers to clear it. "Seeing every state" in
   `patterns/working-without-a-backend.md` shows each on the screen.

## Rules

1. Colours, distances, sizes, times: `var(--ui-*)`, chosen by purpose (`ui/tokens.md`), never by value. Nothing is restyled for
   one page.
2. One primary action in view at a time: in `PageHeader`, before the first record in the `EmptyState` instead, in a dialog or a form its
   own. `danger` only for what destroys. Verb and object on a Button: "Send invoice".
3. The page root is `Page` with `data-page`, then `PageHeader`; `MosaicDashboard` has its heading in the first tile instead. Buttons that change something carry `data-action` with the
   name of the call, fields a `name`: an agent finds them by these.
4. The page's own `<style scoped>` holds grid and gap, no new component. A piece that is missing is written in
   `src/ui/<Name>/` in the same manner and gets a line in `src/ui/INDEX.md`.
5. Texts of a page stand in its `messages.ts`; dates, money and numbers go through `@/ui/format`.
6. Motion comes with the pieces. Do not add any.
7. No card in a card, no row of equal figures nobody asked for, no badge on the normal case, no label above a heading.

## Before you say it is done

- `bun run check` finds nothing, `bun run lint` ends with `ui-lint: clean`; else it names the rule and the line. A project that was not made
  with `start` has its own type check and no `lint` of this kind: run what it has.
- Look at the page at 1280 and 390 pixels, light and dark. One thing leads; nothing is cut; nothing scrolls sideways.
- Press through what it offers once: open, filter, create, delete, reload, Back.
- Asked to judge a page, or it matters: `checklist.md` (12 KB), from the picture to the code.
- Say what you copied, what you wrote yourself, and what still waits for a server.

## Something is missing

`bun copy.ts list <word>` and `not-here.md` say what to take instead. Not there either: build it from the primitives, and say so.
Never import a package for it, never invent a prop.
