---
name: govengers-ui
description: Build or change the interface of a Vue 3 business application with govengers/ui, components, blocks and whole pages that are copied into the project. Use to set up a frontend in one of eight looks, to add a piece (table, file upload, dialog, chart, board, chat), to build a page (list, record, settings, dashboard, sign-in), to give a prototype clickable data without a backend, or to check pages against its rules. Not for React, not for marketing pages.
---

# govengers/ui

Vue 3 and TypeScript source that is copied into a project and belongs to it from then on. No package, no Tailwind, no
component library beside it. How things look comes only from CSS custom properties `--ui-*`; a project keeps one look.

Everything stands under https://govengers.github.io/ui/ as plain files:

| Read | For |
|------|-----|
| `llms.txt` (13 KB) | every piece in one line, and what to take for what is not there |
| `ui/<Name>.md`, `ui/blocks/<Name>.md`, `pages/<Name>.md` | one piece: when to take it, an example, props, slots, events, gotchas |
| `patterns/<name>.md` | one task: `building-a-list-page`, `building-a-form`, `showing-live-data`, `working-without-a-backend`, `adding-to-an-app-that-exists`, `showing-figures` |
| `looks.md`, `looks/<look>.md` | which look for whom; what goes with one |
| `apps.md`, `apps/<name>.md` | whole sample applications: the pieces behind every view, the source |

**One command copies.** Fetch it once into the project's folder and run it with node or bun:

```sh
curl -fsSO https://govengers.github.io/ui/copy.mjs
node copy.mjs --help
```

It writes files with their folders, adds the tokens and texts they need, keeps `src/ui/INDEX.md`, never overwrites a file
that is there, and prints what is left to do. Do what it prints. It is one readable file without dependencies. Where
no command can be run, `r/<Name>.json` holds the files (`files[].target`, `files[].content`) and `meta.order` the items
to write before it.

The project has `docs/ui/workbooks/` already: follow `copy-piece`, `build-page` or `review-ui` there instead of this page.

## Set a project up

1. The look: the person named one, else read `looks.md` and take the row whose "For" fits the people who use the product.
   Say which and why in one sentence. Do not mix looks.
2. `node copy.mjs start <look> --name "<Product>"` in the project's folder, empty or not. In a folder with files, those stay;
   the new version lies beside each as `<file>.new` to merge.
3. `bun install`, `bun run dev`, look at it, then `bun run check` and `bun run lint`.
4. Fill the lines in angle brackets in `DESIGN.md`. It is the contract every later page is built against.

The frame (`src/App.vue`) has the areas in `nav`, the most used first, and the person in `account`. The data lives in
`src/mock/data.ts` until there is a server. With a govengers/livewire server and sign-in: `start <look> --livewire`.

## Add a piece

To an app with its own styles that wants only this one: `patterns/adding-to-an-app-that-exists.md` first, it has the three
places to change and leaves the page around it as it is.

1. Find it: `node copy.mjs list <word>` or `llms.txt`. Read its page; check "Use something else when".
2. `node copy.mjs <Name...>`. What it needs comes along; no need to read those pages unless you call them.
3. Use it as the example on its page does. Props and slots are those of the page, no others.
4. It shows live data (`*`): pass the descriptors `live.x`, `calls.y`, `uploads.z` from `@/api/api` as props, never fetch in a
   page. Missing ones are added in `src/mock/data.ts`; without that folder and without a server, `node copy.mjs mock-server`
   writes it.

## Build a page

1. Say what the page is for, for whom, and which records it shows. Take the recipe that fits:

   | The page | Recipe |
   |----------|--------|
   | many records: find, compare, filter, act | `ListPage` |
   | records known by a face or a name | `Directory` |
   | one record: its fields, state, related lists | `DetailPage` |
   | the start: one leading figure / unlike tiles / one figure and what waits / what is late or stuck | `FigureDashboard` / `MosaicDashboard` / `Dashboard` / `WatchDashboard` |
   | preferences | `SettingsPage` |
   | sign-in | `LoginPage` |
   | anything else: a plan, a conversation, a document beside its fields | the view of a sample application, `apps.md` |

2. The data first, in `src/mock/data.ts`: the record's interface, its rows, its fields, its calls, the exported types.
   `patterns/working-without-a-backend.md` has one kind of record from end to end. Rows are believable and add up.
3. `node copy.mjs ListPage --as invoice,invoices` puts the recipe into `src/pages/Invoices/`, renamed. Then, in this order:
   the columns, facets, tabs and actions in `invoices.list.ts`; the texts in `messages.ts`, every language; the cells,
   the drawer and the create form in `ListPage.vue`; the parameters in `actions.ts`. "When copying" on the recipe's page
   lists every place. Take out what your records do not have; leave how it works.
4. The route in `src/router.ts` with `meta: { page, title, intent }`, the area in `nav` of `src/App.vue`.
5. Every state: loading is a skeleton in the shape of the result, an error a `Banner` with Retry, empty says what will
   stand here and gives one action, a filter without result offers to clear it. A failed read never looks empty.

## Rules

1. Colours, distances, sizes, times: `var(--ui-*)`, chosen by purpose (`ui/tokens.md`), never by value. Nothing is restyled for
   one page.
2. One `variant="primary"` per page, in `PageHeader`. `danger` only for what destroys. Verb and object on a Button:
   "Send invoice".
3. The page root is `Page` with `data-page`, then `PageHeader`. Buttons that change something carry `data-action` with the
   name of the call, fields a `name`: an agent finds them by these.
4. The page's own `<style scoped>` holds grid and gap, no new component. A piece that is missing is written in
   `src/ui/<Name>/` in the same manner and gets a line in `src/ui/INDEX.md`.
5. Texts of a page stand in its `messages.ts`; dates, money and numbers go through `@/ui/format`.
6. Motion comes with the pieces. Do not add any.
7. No card in a card, no row of equal figures nobody asked for, no badge on the normal case, no label above a heading.

## Before you say it is done

- `bun run check` and `bun run lint` print nothing but their name. `lint` names the rule and the line.
- Look at the page at 1280 and 390 pixels, light and dark. One thing leads; nothing is cut; nothing scrolls sideways.
- Press through it once: open, filter, create, delete, reload, Back.
- Asked to judge a page, or it matters: `checklist.md` (12 KB), from the picture to the code.
- Say what you copied, what you wrote yourself, and what still waits for a server.

## Something is missing

`llms.txt` ends with "Not here, use this". Not in that list either: build it from the primitives, and say so. Never import a
package for it, never invent a prop.
