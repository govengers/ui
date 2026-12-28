---
name: Tabs
tier: primitive
group: Frame
line: Row of tabs with optional counts, as buttons or as router links
intent: [sub navigation, segmented navigation, counted tabs, tabs, tab list, list tabs, CountedTabs]
uses: [Badge]
livewire: false
status: ready
laws: [law-of-similarity, law-of-uniform-connectedness, working-memory]
---

# Tabs

A row of tabs with an accent line under the active one and an optional count per tab; the line slides
to a newly chosen tab (D119). Plain
items make a keyboard-operable tab list; items with `to` make a nav of router links, the counted
tabs of a list page.

## When to use it

- A few views of the same thing, one at a time: a customer's profile, orders and files.
- The counted views of a list ("Open 12"), as links, so that each view has an address.

## Use something else when

- The main areas of the application: the `nav` of [AppShell](../AppShell/AppShell.md).
- Steps that follow each other: [Stepper](../blocks/Stepper/Stepper.md).
- The same things drawn another way (list, tiles, timeline), or a period over a figure:
  [SegmentedControl](../SegmentedControl/SegmentedControl.md).
- One value in a form: [RadioGroup](../RadioGroup/RadioGroup.md).
- Narrowing a list by several values at once: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Tabs.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Badge` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Tabs.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `TabItem[]` | required | `{ value, label, count?, to?, disabled? }`; all items carry `to` or none do |
| `modelValue` | `string` | none | the active `value`, in both forms |
| `size` | `sm \| md` | `md` | |
| `label` | `string` | none | `aria-label` of the tab list or nav; set it when a page has more than one |

`TabItem` is exported from `Tabs.vue`. `count` renders as a small pill Badge after the label,
`accent` on the active tab, `neutral` on the others.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string` | a tab of the tab list is clicked or reached by arrow, Home or End |

## Agent

The tab list form is `role="tablist"` with `role="tab"` buttons and `aria-selected`; the routed
form is a `nav` of links with `aria-current="page"` on the active one. Either way the agent finds a
tab by its label and the count is part of its name ("Open 12").

## Gotchas

- The line slides only when `modelValue` changes. It stands at once on the first render, for counts
  that arrive and for a new size, and so in a route that mounts its own Tabs for every page: keep one
  Tabs mounted across the pages to see it slide.
- The selected tab differs by its colour and the line only. A heavier weight would widen it and move
  its neighbours at every choice.
- The line is measured (`offsetLeft`, `offsetWidth`), not laid out: a strip in a panel that is not
  shown gets it when it shows. A writing direction switched under a mounted Tabs moves the tabs
  without a size change, so remount it (`:key="locale"`).
- Panels are not part of this component: the page renders the content for `modelValue` right
  below the tabs. `aria-controls` is optional in the tab pattern and left out here, since the panel
  belongs to the page.
- In the routed form `modelValue` decides the active tab, not the router: vue-router ignores the
  query when it marks links active, so `?status=open` and `?status=closed` would both count as the
  current route. Derive `modelValue` from the route on the page; the routed form never emits.
- Keyboard in the tab list: Tab enters at the active tab (or the first enabled one when none
  is active), ArrowLeft and ArrowRight move and select with wrap-around, Home and End jump to the
  ends, disabled tabs are skipped.
- A disabled routed item is an `a` without `href`: shown, not focusable, not followed.
- Tabs wider than their box scroll sideways inside the strip (in a `PageHeader` too). The active
  tab is scrolled into the strip on mount and whenever `modelValue` changes; a change of the items
  (counts that arrive later widen the tabs, also when changed in place) or of the strip's size (a
  rotation, a narrower window) places it again unless the user has scrolled the strip since the
  active tab last changed: a wheel, a swipe, a press on the strip itself (its scrollbar), or the
  arrow, Home and End keys in a nav of links. A tap on a tab or the Tab key is no scroll. Only the
  strip scrolls, never the page. Nothing but the tab cut at the edge shows that more follow.
