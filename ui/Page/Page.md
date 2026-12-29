---
name: Page
tier: layout
group: Frame
line: The content column of a page: its width, margins and rhythm, or panes that fill the screen
intent: [container, page width, page, content column, page root, page transition, full height page, split panes, max width]
uses: []
livewire: false
status: ready
laws: [aesthetic-usability-effect, law-of-proximity, occams-razor]
---

# Page

The content column of every page: margin, width and the room between its blocks, all from one measure
(`--ui-page-p`). `page` and `content` begin on the same left edge, so nothing jumps between a list and the form
behind it; `full` and `fill` go to the edges of the screen, which on a wide one lie further out. Every page
component's root is a `Page` carrying `data-page` (D23); `ui-lint` checks both.

## When to use it

- The root of every page component; it carries `data-page`.
- `content` for forms, settings and text, `page` for lists, records and dashboards, `full` for monitors
  and wide tables, `fill` for a chat, a board, a mailbox: the page stands and its panes scroll.

## Use something else when

- The navigation and top bar around all pages: [AppShell](../AppShell/AppShell.md).
- One framed part of a page: [Card](../Card/Card.md).
- A record beside its list: [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Page.vue` | to use it: skim; to change it: read | the behaviour |
| `panes.css` | to change how the blocks of a page touch | what is a pane, and where its lines run |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Page.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `width` | `content \| page \| full \| fill` | `page` | `--ui-content-max` (48rem), `--ui-page-max` (80rem), the screen, the screen in both directions |

## Slots

| Slot | Content |
|------|---------|
| default | `PageHeader` first, then cards, tables, forms. In `fill` the last child takes the height that is left; dialogs, popovers and hidden elements after it do not count |

## Blocks that touch

In a look with `--ui-page-blocks: touch` (`slate`) the blocks right under a `Page` are panes: they go over the margin to both
edges, and one line stands between two of them. In an [AppShell](../AppShell/AppShell.md) the ground of the navigation comes out
below the last one, as the frame they lie in; a short page is a short page. The page does nothing for it.

| Under the `Page` | Becomes |
|------------------|---------|
| `Card`, `DetailForm`, `Table`, `SearchTable` | one pane; the toolbar and the pages of a table stay on the edge of the text |
| a box or a list with nothing in it but Cards, forms and `section`s | a row of panes in the columns that box has |
| a box with `data-panes` | the same for a mixed row: what is no Card in it gets the padding of one, a box of Cards is a column whose last one goes down to the end of the row, a `BrandPanel` fills its pane. May stand in another one |
| `DetailDrawer` with a list | two panes: the list, and the record as high as the screen. What stands over the table in the list, tabs or a search, stays on the edge of the text, when it is right in the slot. Figures in place of the table, in a box with `data-panes`, are panes as well |
| everything else | stands in the margin, with the room of the page around it |

## Motion

A page that takes the place of another one fades in over `--ui-duration-fast`, half of it already there in the first
frame: from nothing the bare ground would be seen between the two. It is there from the first
moment and can be pressed and typed in. The first page of a visit does not move, and neither does one whose pane
covers a phone (`Panes`): it stands over the bars of the shell at once.

## Agent

`<Page data-page="customers.list">`: the value is `<area>.<page>` and is what `app-map.json`
lists (D24).

## Gotchas

- In a look with `--ui-header-place: beside` (`paper`) a `page` and a `content` page keep a margin of `--ui-header-w` free, and
  `PageHeader` stands in it, as a direct child of the `Page`. So in an `AppShell` with the layout `top`, from 78rem on, without a
  list or a dock; everywhere else the header stands above.
- `Page` is not the shell. The `AppShell` renders navigation and banners; `Page` sits in its
  main slot (or under the router view).
- `fill` needs the height of its parent: in `AppShell` it has it, elsewhere give the box around it a height. For a list
  beside what is open of it take [Panes](../Panes/Panes.md): it stacks them on a phone, with the way back. A pane of your
  own scrolls with `overflow: auto`; panes that reach the edges set `--ui-page-p: 0px` on the `Page`. What stands last
  keeps 14rem: in a place too low for that and the head, a phone on its side, the page scrolls after all.
- On paper the page stands alone, light, and the pieces leave out what can only be pressed. What the page lays out in columns by itself
  gets one in `@media print` (`.columns { display: block; }`), a block that is read as one `break-inside: avoid`. A page about one
  document prints that instead: [PageViewer](../blocks/PageViewer/PageViewer.md) with `main`.
- Two addresses with the same page component (another record) keep the page: give the `RouterView` a key
  when that change should look like one.
- In a bare shell a `content` page stands in the middle, as there is no navigation to line up with.
