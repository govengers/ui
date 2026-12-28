---
name: PageHeader
tier: layout
group: Frame
line: Page title with subtitle, back link, page actions and a row for tabs
intent: [heading, back link, page actions, page title, page header, counted tabs row, loading title]
uses: [Button, Icon, Skeleton]
livewire: false
status: ready
laws: [fittss-law, hicks-law, law-of-proximity, serial-position-effect, von-restorff-effect]
---

# PageHeader

The first child of every `Page`: the h1, an optional subtitle and back link, the page's actions
on the right, and a row for `Tabs` underneath. One primary action per page lives here.

## When to use it

- The first child of every `Page`: it holds the h1 and the page's one primary action.
- A detail page passes `loading` until its record is there, so the title's line is held.

## Use something else when

- The heading of one part of a page: the `title` of [Card](../Card/Card.md).
- Save and Cancel of a form: [ActionBar](../ActionBar/ActionBar.md).
- The heading of a panel or a dialog: the `title` of [Sheet](../Sheet/Sheet.md) or
  [Dialog](../Dialog/Dialog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `PageHeader.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Button`, `Icon`, `Skeleton` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `PageHeader.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | the h1; the `title` slot overrides it |
| `subtitle` | `string` | none | muted line under the title |
| `back` | `RouteLocationRaw` | none | ghost arrow button before the title |
| `backLabel` | `string` | `Back` | accessible name of the back button; pass the translated word |
| `loading` | `boolean` | `false` | the record behind the title is still on its way: a Skeleton bar holds the title's line (the heading reads `ui.loading`) and, unless `subtitle` or the `subtitle` slot is given, the subtitle's; the header says `aria-busy` (D107) |

## Slots

| Slot | Content |
|------|---------|
| `title`, `subtitle` | rich versions of the props |
| `actions` | `Button`s and a `Menu`; at most one `variant="primary"` |
| `tabs` | a `Tabs` for the counted views of a list page (D32) |

## Loading

A detail page whose title comes from its record passes `loading` while the record loads
(`!error && loading` without data) instead of a placeholder name such as "Customer" that the real
name replaces a moment later. Keep `title` set to that fallback: it shows on an error. A subtitle
that does not depend on the record stays as it is; one that does is left out while loading, and
its line is held by a bar.

## Agent

The primary action in `actions` carries `data-action`. The driver finds a page's main action
by `[data-page] .ui-page-header [data-action]`.

## Gotchas

- A preset may make it a band from edge to edge, or rule it off (`--ui-header-*`, D128). It must then
  be the first thing in a `Page`: the band goes up to the page's top edge.
- A loading bar holds one line. A long title that wraps on a phone still pushes the header down
  when it arrives; nothing can know its length before the data.
- The bar is a Skeleton laid absolutely across a no-break space in an inline-block, so the line is
  exactly one line box of the heading or the paragraph. A Skeleton placed as content would be
  1.5em tall (its padding plus the bar), more than a heading's line, and the header would move
  when the text replaced it.

- The `tabs` row is never wider than the header: a `Tabs` strip longer than the screen scrolls
  sideways inside it, so a page with many counted tabs does not scroll sideways on a phone. The
  row has `min-width: 0`; without it a flex item cannot shrink below its content and the strip
  set the width of the whole page.
