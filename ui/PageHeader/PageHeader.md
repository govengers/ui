---
name: PageHeader
tier: layout
group: Frame
line: The head of a page: the way up, title and status, facts, actions that fold, views, and a bar that stays
intent: [heading, back link, page actions, page title, page header, counted tabs row, loading title, record header, sticky header, overflow actions, key facts]
uses: [beyond, Breadcrumb, Button, fit, focus, Icon, Menu, Skeleton, Tooltip]
livewire: false
status: ready
laws: [fittss-law, hicks-law, law-of-proximity, serial-position-effect, von-restorff-effect]
---

# PageHeader

The first child of every `Page`: the h1 with the way up above it, the record's status beside it, what to
know at a glance under it, and the page's actions at the end. Of the actions as many stand there as have
room; the rest is in one menu. On a page below another one, title and actions stay in a bar once they
have scrolled away.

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
| `PageHeader.vue`, `PageActions.vue` | to use it: skim; to change it: read | the header, the row of actions |
| the cards of `Breadcrumb`, `Menu`, `fit` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `PageHeader.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | the h1; the `title` slot overrides it, the bar that stays shows this one |
| `subtitle` | `string` | none | muted line under the title |
| `back` | `RouteLocationRaw` | none | one level up, a link above the title |
| `backLabel` | `string` | `ui.back` | the name of that page: "Customers" says more than "Back" |
| `trail` | `readonly Crumb[]` | none | two and more levels up, from the top down, without this page: `{ label, to }` |
| `actions` | `readonly PageAction[]` | `[]` | see below |
| `facts` | `readonly Fact[]` | `[]` | `{ label, value?, to?, tone? }`, three to six, the ones somebody asks for first in front: on a phone two stand beside each other, and the last of an odd number has the line to itself. Without a value a bar while `loading`, else a dash. `tone` (`'warning' \| 'danger'`) for one somebody has to see to, whose words say why: "Jan 4, two days late" |
| `sticky` | `boolean` | on with `back` or `trail` | the bar with title and actions that stays; needs a `Page` around it |
| `loading` | `boolean \| 'title' \| 'subtitle' \| 'facts'` | `false` | the record behind the title is on its way: bars hold the lines of the title, of the values in `facts` and, unless `subtitle` or its slot is given, of the subtitle; the header says `aria-busy` (D107). `'title'`: the title alone, on a page that never has a subtitle. `'subtitle'`: the page has a name of its own, the line under it is on its way, and the actions stand where they will stand then. `'facts'`: the same for the values in `facts` |
| `expected` | `string` | none | while the subtitle is on its way: a sentence about as long as it, so that the bars take as many lines and nothing under them moves when it comes. The sentence itself with likely figures is best; nobody sees or hears it |

`PageAction` is a `MenuItem` (`label`, `icon`, `action`, `to`, `run`, `disabled`, `danger`) with `primary`
(one at most: at the end of the row, the last to fold), `quiet` (the primary one keeps its place and looks like the others,
while the next step is somewhere else: a field that asks for a word), `also` (on the first of the others: the second answer
to one question, such as "Ask for changes" beside "Approve"; where the title leaves room for one of the two alone, both take the row under it), `loading` and `folded` (always in the menu). The
order is the priority: the last one folds first. One with `danger` is always in the menu, under a line, and never
the primary one; so is one with `items` or `checked`, as a Button shows neither. When not even the primary one has room beside the title, the actions take a row under it.

The bar that stays has the primary action and the menu, as soon as those of the header are no longer all in sight: the
main action is on the screen once. An action that would be alone in the menu stands there as a Button: approve and send
back. It keeps 12rem for the title: what would take them is in the menu there, the primary action as the first one.

## Slots

| Slot | Content |
|------|---------|
| `title`, `subtitle` | rich versions of the props |
| `nav` | at the end of the line with the way up: [RecordNav](../blocks/RecordNav/RecordNav.md), to the next record |
| `status` | a `Badge` beside the title |
| `actions` | controls that are no actions: a period, a switch of views. They do not fold: without room for both in one line they stand over the primary action, which keeps its words in one. On a phone that is one control, a PeriodPicker or a SegmentedControl of two or three words |
| `tabs` | a `Tabs` for the counted views of a list page (D32) |

## Keys

| Keys | What |
|------|------|
| `Tab` | the bar that stays, while it shows, then the way up, the actions, the tabs |

Who is on a Button of the bar while the page goes back to its top is on the same one of the header then. An action
that folds while the focus is on it hands it to the menu.

## Motion

The bar comes down and in within `--ui-duration-fast` when the title has gone. Under reduced motion it
fades. Actions fold without motion, as they do so while the window changes.

## Texts

`ui.back`, `ui.actions`, `ui.loading`.

## Loading

A detail page whose title comes from its record passes `loading` while the record loads
(`!error && loading` without data) instead of a placeholder name such as "Customer" that the real
name replaces a moment later. Give it the `actions` already, `disabled`: they hold their place, on a phone a row of
their own. Keep `title` set to that fallback: it shows on an error. A subtitle
that does not depend on the record stays as it is; one that does is left out while loading, and
its line is held by a bar.

## Agent

An action's `action` is rendered as `data-action`, on its Button or on its entry of the menu. The driver
finds a page's main action by `[data-page] .ui-page-header [data-action]`.

## Gotchas

- In a look with `--ui-header-place: beside` (`paper`) it stands in the margin of the `Page` where the shell has the room
  ([Page](../Page/Page.md)): title, actions, facts and tabs under each other, there while the page scrolls,
  without the bar. One that is higher than the screen goes along until its end is in sight and stays then. Try the
  longest name of a record there; the margin is `--ui-header-w` wide. The controls of the `actions` slot and the
  actions share the rows there, and the actions fold by the width of the margin, not by what the title leaves.
- A preset may make it a band from edge to edge, or rule it off (`--ui-header-*`, D128). It must then
  be the first thing in a `Page`: the band goes up to the page's top edge.
- On phones the bar lies over the shell's top bar instead of taking more of the screen. A sticky table
  head or a toolbar that reads `--ui-sticky-top` stops under the bar at every width.
- An action that goes once it is done leaves its place to the one beside it: the second half of a double click does nothing there.
- What listens to the header hears its bar too: `v-bind="useSteady(...)"` ([steady](../steady.md)) guards both.
- A title the bar cuts is said in full by a tooltip, by a finger's press too.
- Actions given in the slot do not fold, are not in the bar that stays, and wrap under the title.
- A loading bar holds one line. A long title that wraps on a phone still pushes the header down
  when it arrives; nothing can know its length before the data. A subtitle that is a sentence takes two and more lines on a phone, and beside
  the page in a look that has the header in the margin: say with `expected` how long it will be.
- On paper it keeps the title, the facts and a [PeriodPicker](../blocks/PeriodPicker/PeriodPicker.md); the way up, the bar
  and all other actions are not printed.
