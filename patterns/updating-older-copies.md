---
name: Updating older copies
tier: pattern
line: Copies made by hand, before there was a copy command, brought to today's version, with every name that is gone
intent: [upgrade, update copies, migrate, old version, breaking changes, renamed props, missing tokens, copied.json, changelog of the collection]
uses: [Dialog, Input, Stepper, ColumnsPicker]
livewire: false
status: ready
---

# Updating older copies

For a project whose `src/ui/` was copied by hand: each file names its commit in the first line (`<!-- govengers/ui Button @ 9fe8ba1 -->`),
and there is no `src/ui/copied.json`. The tables compare the last version before the change, `6693050`, with today's.
A project that has the record goes the same way, without the tables.

## The order

1. Commit what is there. Let its type check, tests and build run, and take pictures of three pages at 1280 and 390 pixels: afterwards you compare.
2. `bun copy.ts --update`, without a name (with a checkout: `bun <checkout>/scripts/copy.ts --update --to <project>`). It takes every
   copy in `src/ui/` at once, and that is the point: pieces of two versions do not fit each other. A file that still says what its commit
   said is replaced. One that was changed in the project stays, with the new version beside it as `<file>.new`.
   A `copy.mjs` in the project is the same command from before it ran on Bun: delete it, then `curl -fsSO https://govengers.github.io/ui/copy.ts`.
3. Merge each `.new` file, then delete it. What the project had changed shows
   `curl -s https://raw.githubusercontent.com/govengers/ui/<commit>/ui/format.ts | diff - src/ui/format.ts`: put that into the new text and keep the new first line.
   What the project had taken out may be needed by a newer piece.
4. Do what the command prints under "Left to do": packages, the two stylesheets `src/main.ts` does not load yet, files the collection no longer has.
5. Type check. It finds what is gone from a script, and a wrong value of a prop. It does not find a prop or an event that a piece no longer
   has: that becomes an attribute nobody reads. Search your templates for the pieces in the tables below, and your styles for the tokens.
6. Tests, build, and the same three pages again, by day and by night: "What to look at", below.

`src/pages/` is yours and stays as it is: a recipe is written once and then belongs to the project. In `vite.config.ts` older projects lack
`build.cssTarget`: [The build](adding-to-an-app-that-exists.md) says why it is needed. The lint script, the workbooks and the skills a project was
given at its start stay as well: `bun copy.ts start <look>` in an empty folder writes today's, to take over by hand.

## Tokens that are gone

A style that reads one of them is silently without that value. This finds them:

```sh
grep -rnE -- '--ui-(amber-[19]00|green-[19]00|red-(100|500|900)|danger-(hover|active)|on-danger|skeleton-shine|tracking-caps)([^a-z-]|$)' src
```

| Gone, after `--ui-` | Now |
|------|-----|
| `danger-hover`, `danger-active`, `on-danger` | `--ui-danger-fill-hover`, `--ui-danger-fill-active`, `--ui-on-danger-fill`. The ground itself is `--ui-danger-fill`; `--ui-danger` is for marks and words |
| `red-100`, `green-100`, `amber-100` | `--ui-danger-soft`, `--ui-success-soft`, `--ui-warning-soft` |
| `red-900`, `green-900`, `amber-900` | `--ui-on-danger-soft`, `--ui-on-success-soft`, `--ui-on-warning-soft` |
| `red-500` | `--ui-danger` |
| `skeleton-shine` | none: a placeholder pulses in `--ui-skeleton` |
| `tracking-caps` | none: no piece writes in capitals |

## Files that moved or are gone

| Was, in `src/ui/` | Now |
|-----|-----|
| `changelog.ts` | `releases.ts`, with the same functions |
| `Popover/place.ts` | `place.ts`; every option of `place()` may be left out |
| `blocks/StatusTile/` | `StatusTile/`, with other props (below) |
| `blocks/FileUpload/fileUpload.ts` | `uploads.ts` and `useUploads.ts` beside it |
| `AppShell/more.ts`, `Table/Table.phone.css`, `blocks/AgentDock/composer.ts` and `follow.ts`, `blocks/Board/drag.ts`, `blocks/FacetFilter/FacetCascade.vue` | parts of their piece, which does without them |

A deep import of a helper that is not named here (from `columns.ts`, `palette.ts`, `inbox.ts`, `searchTable.ts`, `stepper.ts`, `workflow.ts`, `job.ts`)
fails in the type check if it is gone. The icon `sparkles` is gone, other former names still work.

## Props, events and slots

| Piece | Was | Now |
|-------|-----|-----|
| ActionBar | `align` | the Buttons stand at the end; slot `danger` for what stands apart from them |
| Badge | `pill` | the look rounds it, `--ui-radius-badge` |
| Card | `interactive` | `to`: only a card that leads somewhere reacts |
| ColumnsPicker | `columns`, `v-model`, `storage-key` | `:choice="choice"` with `const choice = useColumns(columns, { storageKey })`; the table takes `choice.shown.value` |
| CommandPalette | `hotkey="k"` | `hotkey="mod+k"` |
| ConnectionBanner | `force` with a state of the connection | `offline`, `server`, `session`, `version` or `back` |
| DetailDrawer | slot scope `loading`, `error` | only `item`: the drawer shows both itself |
| DetailForm | `cancel-label`, `@cancelled`; slot scope `conflicts`, `disabled` | `@discarded`; the form asks about conflicts itself |
| Input | `type` `number`; `date`, `time`, `datetime-local`; `min`, `max`, `step` | [NumberField](../ui/NumberField/NumberField.md), [DateField](../ui/DateField/DateField.md), [TimeField](../ui/TimeField/TimeField.md). The value is `string \| null`, never a number |
| LiveForm | `conflicts` as names | `{ name, theirs, by }[]`; `reset()` returns its undo |
| SearchTable | slot `chips` | `toolbar`; `ColumnsPicker` goes into `tools` |
| Sheet | `width` | `size`: `sm`, `md`, `lg`, `xl` for 20, 28, 40, 56rem |
| StatusTile | `delta`, `period`; `invert`; `state` with `state-label` | `:compare="{ value, label }"` with the number from before, `relative` for percent; `better="less"`; `:state="{ tone, label }"`. `value` is a number, `format` writes it |
| Stepper | `can-continue`, `@blocked`; `busy`; `finish-label`, `finish-action`; `linear`; `description` of a step; `@enter` | in the step: `check`; `run`; `continueLabel` and `action` of the last one; nothing for `linear`; `text`. `@update:model-value` for `@enter`, though not for the first step |
| Table | `sticky-header` | always so; exposes no `toggleAll` |
| UpdateHint | `force` | none |
| WhatsNew | `force`; `title`, `limit`, `inline`, slots `default` and `actions` | `v-model:open` for "What's new" in a menu; the rest is the piece's own |
| `useTheme` | `persist(theme)` | `persist({ theme, density, motion })` |
| RangePicker | `op: 'lte'` for the end, `toLocalInput`, `fromLocalInput` | `op: 'lt'`, for a day the day after it: the server has to know `lt` |

Texts your own code took from `ui.*` and that are gone show their key: `first`, `last`, `dropFiles`, `browse`, `ready`, `step`, `gotIt`, `chat`, `guide`, `drive`,
`changedElsewhere`, `moveToColumn`, `paletteEmpty`, `paletteNoResultsHint`, `paletteKeys`, `quickActions`, `copyFailed`, `updateAvailable`, `notificationsUnread`,
`feedbackText`, `includeScreenshot`, `sendFailed`, `reconnecting`. In a `messages.ts` you kept, take `pageOf`, `impersonating` and `stopImpersonating` from the new
file: the pieces no longer give the old ones all that stands between their braces.

## What changed without another name

- `ConnectionBanner` is a line at the foot of the page, over the tabs of a phone, and no longer a row above it: take `AppShell` and `Panes` along, which give it the room. What your own code
  fixes to the lower edge of the screen stands on it with `bottom: var(--ui-sticky-bottom)`.
- `Dialog` with `variant="danger"` has the role `alertdialog`. A test or an agent that looks for `dialog` no longer finds it.
- `Select` shows its choice in a button of its own, with the `hint` of the option where your options have one. A test that finds "Cancel" by a part of the name may now find two: ask for the exact one.
- `EmptyState` has no sign unless its `kind` or `icon` brings one; `kind` says why nothing is there, and without it a filter is to blame.
- `Pagination` with one page says how many there are, without arrows and page numbers.
- `formatAge` writes the date from a week on.
- The look `neutral` has letters of its own (`fonts/neutral.css`), a white page and another room at its sides, which grows with the window. A header of your own that stands in line with a `Page` takes `var(--ui-page-p)` as its padding.

## What to look at

A page with a list, one with a form in a dialog, and the first page, each at 1280 and 390 pixels, by day and by night. Your own header and tables beside the pieces:
do they begin on the same line? Numbers in fields, the question before something is deleted, the message after it. Then open and close a dialog and a menu: when
they only appear, `motion.css` is not loaded.
