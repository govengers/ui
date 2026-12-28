---
name: Icon
tier: primitive
group: Surfaces
line: A Lucide icon by its name, in three sizes with one weight of line
intent: [symbol, lucide, glyph, icon, pictogram, spinner]
uses: []
livewire: false
status: ready
laws: [law-of-pragnanz]
---

# Icon

One inline SVG from a curated set of Lucide icons in `icons.ts`. Decorative unless it gets a
`label`, then it is announced as an image. Every name is listed below: take one from there, never
guess one.

## When to use it

- Beside a word, when it makes the word quicker to find: an action in a menu, an area in the navigation.
- Alone in a control everybody knows by its picture, with the control's name in `label` of the `Button`.
- As the shape of a state in a list, with `label`, so that the state does not depend on colour.

An icon that adds nothing to its word stays away.

## Use something else when

- It can be pressed: [Button](../Button/Button.md) with a `label`, the icon in its slot.
- It is a person: [Avatar](../Avatar/Avatar.md).
- A list has no entries: [EmptyState](../EmptyState/EmptyState.md), which takes the icon's name.
- A Button is working: `loading` of [Button](../Button/Button.md) brings its own spinner.
- A result is on its way: [Skeleton](../Skeleton/Skeleton.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract and the names |
| `Icon.vue`, `icons.ts` | to use it: skim; to change it: read | the behaviour and the drawings |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `names.ts`, `IconFinder.vue`, `Icon.demo.vue`, `*.test.ts` | the search of the demo and the tests are not copied; what they know stands under Names |
| other pieces | one piece per need |

`LICENSE` (Lucide, ISC and MIT) is copied along with `icons.ts`.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `name` | `IconName` | required | a name from the list below; any other fails `vue-tsc` |
| `size` | `sm \| md \| lg` | `md` | 16, 20 or 24 px: `--ui-icon-sm`, `--ui-icon-md`, `--ui-icon-lg`; a look may change one (18 px for `sm` in signal and for `md` in slate) |
| `label` | `string` | none | accessible name; omit it beside text and in a control that has its own |
| `busy` | `boolean` | `false` | turns while something runs; for `loader-circle` and `refresh-cw` |

`sm` stands beside small text (12 and 14 px) and in tables, `md` alone in a control, in the navigation and beside
16 px text, `lg` on its own in an empty state or a drop area.

## Names

The names are Lucide's own (version 1.96.0). What stands behind a name is what the icon says in our applications: one
meaning has one icon, everywhere.

- **Getting around**: `house` start page; `menu` open the navigation; `search` search; `command` the Cmd key; `layout-grid` all areas, tiles; `panel-left` put a list away, get it back; `panel-right` put details away, get them back; `list` rows, list view; `square-kanban` board view; `arrow-left` back; `arrow-right` go there; `arrow-up` up, ascending; `arrow-down` down, descending; `chevron-left` previous page; `chevron-right` next page, folded; `chevron-up` fold in; `chevron-down` open a choice; `chevrons-left` first page; `chevrons-right` last page; `ellipsis` more actions; `ellipsis-vertical` more actions in a row; `external-link` opens another site; `maximize` full screen; `log-out` sign out.
- **Changing something**: `plus` add, new; `minus` less, partly chosen; `x` close, clear; `check` done, chosen; `pencil` edit; `copy` copy, duplicate; `trash` delete; `undo-2` undo; `redo-2` redo; `refresh-cw` reload, try again; `download` download, export; `upload` upload, import; `printer` print; `link` link, shared by link; `share-2` share.
- **Adjusting the view**: `funnel` filter; `sliders-horizontal` display options; `arrow-up-down` sort; `columns-2` choose columns, side by side; `grip-vertical` drag to move; `zoom-in` larger; `zoom-out` smaller; `eye` view, show; `eye-off` hide; `sun` light theme; `moon` dark theme, night; `settings` settings.
- **State**: `info` note; `lightbulb` tip; `circle-question-mark` help, question; `circle-exclamation-point` error, failed; `triangle-exclamation-point` warning, at risk; `circle-check` finished, all in order; `ban` blocked, not allowed; `loader-circle` working (with busy); `circle` to do, open; `circle-dashed` not planned yet, backlog; `circle-dot` in progress, current; `signal-low` low priority; `signal-medium` medium priority; `signal-high` high priority; `flag` deadline, reported; `diamond` milestone; `wifi-off` offline, no connection; `radio` live, comes by itself; `zap` action, automatic.
- **Time**: `calendar` date; `clock` time, waiting; `rotate-ccw-clock` history, earlier; `bell` notifications; `bell-off` muted; `play` start, run; `pause` pause; `circle-stop` stop what runs.
- **People and access**: `user` person, account; `users` people, customers; `building-complex` company, supplier; `key` API key, access; `lock` locked, private, closed.
- **Money and figures**: `receipt-text` receipt, expense; `credit-card` card payment; `landmark` bank account; `wallet` cash, budget; `percent` tax rate, discount; `chart-column` report, evaluation; `chart-no-axes-gantt` timeline, plan; `trending-up` rising; `trending-down` falling.
- **Goods and work**: `package` article, parcel; `truck` delivery, freight; `warehouse` warehouse, stock; `factory` production; `shopping-cart` purchase, order; `clipboard-list` work order, count; `scan-barcode` scan; `wrench` repair, tool; `route` route, plan of steps; `map-pin` place, address; `arrow-left-right` transfer, match; `split` split; `layers` project, group; `tag` label, price.
- **Documents**: `file` file; `file-text` document, text, PDF; `file-check` approved, matched document; `file-diff` changes in a document; `file-spreadsheet` spreadsheet; `file-archive` ZIP archive; `folder` folder; `folder-open` open folder; `inbox` inbox, new and waiting; `archive` archive, put away; `book` handbook, manual; `image` picture; `camera` take a photo; `paperclip` attachment, attach.
- **Talking**: `message-square` message, comment; `mail` e-mail; `send` send; `reply` answer; `at-sign` mention; `hash` channel, number; `pin` pin, keep on top; `phone` call; `phone-off` end the call; `mic` microphone on; `mic-off` microphone off; `video` video call; `headphones` listen in, audio room; `monitor-up` share the screen; `hand` on it, needs you, take over; `star` favourite; `heart` thanks, like; `thumbs-up` agree, good answer; `thumbs-down` disagree, bad answer; `face-slightly-smiling-plus` add a reaction; `party-popper` well done.
- **Writing**: `letter-b` bold; `italic` italic; `letter-h` heading; `quote` quote; `code` code; `list-ordered` numbered list; `list-checks` tasks, checklist; `corner-down-left` the Enter key.
- **Agents and systems**: `bot` agent, assistant; `terminal` command, console; `cpu` model, computing; `globe` web, language, public; `git-branch` branch, variant; `git-merge` merge; `mouse-pointer` show me on the screen; `corner-down-right` belongs to the line above.

Former names still draw and pass the type check, so a copied piece keeps working; write the current one in new code.
`building-complex` was `building-2`; `chart-column` was `bar-chart-3`; `chart-no-axes-gantt` was `gantt-chart`; `circle-check` was `check-circle`, `check-circle-2`; `circle-exclamation-point` was `alert-circle`, `circle-alert`; `circle-question-mark` was `circle-help`, `help-circle`; `circle-stop` was `square`, `stop-circle`; `columns-2` was `columns`; `ellipsis` was `more-horizontal`; `ellipsis-vertical` was `more-vertical`; `face-slightly-smiling-plus` was `smile-plus`; `funnel` was `filter`; `house` was `home`; `layers` was `layers-3`; `layout-grid` was `grid`; `letter-b` was `bold`; `letter-h` was `heading`; `loader-circle` was `loader`, `loader-2`; `receipt-text` was `receipt`; `refresh-cw` was `refresh`; `rotate-ccw-clock` was `history`; `sliders-horizontal` was `sliders`; `trash` was `trash-2`; `triangle-exclamation-point` was `alert-triangle`, `triangle-alert`.

## Motion

It stands still. With `busy` it turns once in 0.8 s until `busy` is gone; where nothing moves (`--ui-moves` is 0: the system's
setting, or `data-motion` on `<html>`) it stands still, so a word stands beside it ("Saving"). To change one icon for another in the same box, key it and
wrap it in `<Transition name="ui-swap">` inside an element with the class `ui-swap` (`ui/motion.css`).

## Agent

Never the target of `data-action`; the control around it is.

## Gotchas

- A name that comes from data can be wrong at run time. In development it shows a dashed box in the danger colour and
  `console.error` names the icons close to it; in production its place stays empty.
- The line comes from `--ui-icon-stroke` and is 1.75 px at 24, 1.6 at 20 and 1.46 at 16 px, so that all sizes look equally
  dark. Do not set `stroke-width` or a size by hand. A parent with small text gives its icons the small size with
  `--ui-icon-md: var(--ui-icon-sm)`, as `Button` does.
- For a chosen star or heart set `fill: currentColor` on the Icon in the page's or piece's own style.
- `receipt-text` is the receipt without a currency: Lucide's own `receipt` shows a dollar sign, so that name draws this one.
- Name an arrow as if one read from left to right: `arrow-left` is back in every language. `arrow-*`, `chevron-*`, `chevrons-*`
  and `panel-*` with `left` or `right`, and `log-out`, turn by themselves where the text runs from right to left; do not turn them by hand.
- `signal-low` and `signal-medium` hold only the lower bars, at the left: they read as a scale in a column, not alone.

## Adding an icon

1. Check that no icon above has the meaning already.
2. Open the icon on [lucide.dev](https://lucide.dev), copy the content of its `<svg>` and put it under Lucide's name into
   `icons.ts`, in alphabetical order.
3. In this repository, add the name with its meaning to a group in `names.ts` and run `bun test ui/Icon`: it prints the line for
   the list above.
4. Look at it at 16, 20 and 24 px: point at it in the demo.
