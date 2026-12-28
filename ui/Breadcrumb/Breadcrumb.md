---
name: Breadcrumb
tier: layout
group: Frame
line: Where a page stands, from the top down, in one line at every width
intent: [breadcrumb, breadcrumbs, path, hierarchy, parent page, level up, folder path, location]
uses: [fit, focus, Icon, Menu, Tooltip]
livewire: false
status: ready
laws: [jakobs-law, serial-position-effect]
---

# Breadcrumb

The levels above a page, each a link, and the page itself. It never wraps: this page and the level above it always
stand there, and what has no room is behind "...", so that every level is within reach on a phone, too.

## When to use it

- Pages two or more levels deep: a folder in a folder, an order of a customer. In a page's head pass it as
  `trail` to [PageHeader](../PageHeader/PageHeader.md), which draws it.
- On its own above a file view or in a picker that walks through folders.

## Use something else when

- One level up: the `back` of [PageHeader](../PageHeader/PageHeader.md).
- The steps of a process: [Stepper](../blocks/Stepper/Stepper.md).
- Pages beside each other: [Tabs](../Tabs/Tabs.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Breadcrumb.vue`, `CrumbText.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Breadcrumb.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `readonly Crumb[]` | required | `{ label, to? }` from the top down. The last one without `to` is this page. With a `to` on every one the path ends above the page, whose title follows |
| `label` | `string` | `ui.breadcrumb` | its name for assistive technology, where a page has more than one |

## Events

None. A level is a link.

## Slots

None.

## Keys

| Keys | What |
|------|------|
| `Tab` | through the levels and the "...", and to the name of this page where it is cut: a tooltip says all of it |
| `Enter` | opens the level; on "..." opens the menu, whose keys are those of [Menu](../Menu/Menu.md) |

## Texts

`ui.breadcrumb`, `ui.breadcrumbMore`.

## Agent

A landmark with a list of links; this page carries `aria-current="page"`.

## Gotchas

- The home page is no level: the areas and the brand lead there already.
- This page and the level above it always stand there, in the narrowest place too; then the top, then the others from
  here upwards. What has no room is behind the "...". Where even the two are too wide, the one above gives way first.
- One level alone is a way back, with an arrow.
- A name that is cut is said in full by a tooltip; under a finger, where none comes, its level stands in the menu too.
- It is as wide as its place. In a flex row give it `flex: 1; min-width: 0`.
