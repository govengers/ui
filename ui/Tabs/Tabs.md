---
name: Tabs
tier: primitive
group: Frame
line: Row of tabs with icons and counts, as buttons or router links, with panel and address
intent: [sub navigation, segmented navigation, counted tabs, tabs, tab list, tab panel, list tabs, CountedTabs, tab in the url]
uses: [focus, address, Button, Icon, Menu, format]
livewire: false
status: ready
laws: [law-of-similarity, law-of-uniform-connectedness, working-memory]
---

# Tabs

A row of tabs with an accent line under the active one, and for each an icon and a count where they help.
The line slides to a newly chosen tab, what the tab shows is there at once (D119). Plain items make a tab
list for the keyboard, with a `TabPanel` under it; items with `to` make a nav of router links, the counted
views of a list page. More tabs than there is room for fade at the end where they go on, the active one is
scrolled in with a piece of its neighbour, and a menu of all of them stands at the end: for a mouse always, for a
finger where the strip is longer than one and a half of its boxes, or where it ends between two tabs and no cut word
shows that it goes on.

## When to use it

- A few views of the same thing, one at a time: a customer's profile, orders and files.
- The counted views of a list ("Open 12"), as links, so that each view has an address.

## Use something else when

- The main areas of the application: the `nav` of [AppShell](../AppShell/AppShell.md).
- A column of parts beside their content (settings with ten parts): [NavList](../NavList/NavList.md). Tabs are a row.
- Steps that follow each other: [Stepper](../blocks/Stepper/Stepper.md).
- The same things drawn another way (list, tiles, timeline), or a period over a figure:
  [SegmentedControl](../SegmentedControl/SegmentedControl.md).
- One value in a form: [RadioGroup](../RadioGroup/RadioGroup.md).
- Narrowing a list by several values at once: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Tabs.vue`, `TabPanel.vue`, `tabs.ts` | to use it: skim; to change it: read | the behaviour |
| the card of `Menu` | only when changing the menu of all tabs | what the composed piece does |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Tabs.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<script setup lang="ts">
import { useTab } from '@/ui/Tabs/tabs'

const tab = useTab('tab', ['orders', 'invoices'])
</script>

<Tabs id="customer" v-model="tab" :label="customer.name" :items="[{ value: 'orders', label: 'Orders', count }, { value: 'invoices', label: 'Invoices' }]" />
<TabPanel tabs="customer" :value="tab">
  <OrderList v-if="tab === 'orders'" />
  <InvoiceList v-else />
</TabPanel>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `readonly TabItem[]` | required | `{ value, label, icon?, count?, mark?, to?, disabled? }`; all items carry `to` or none do |
| `modelValue` | `string` | none | the active `value`, in both forms |
| `size` | `sm \| md` | `md` | `sm` is lower and closer, for tabs in a card or a panel; the words keep their size |
| `label` | `string` | none | `aria-label` of the tab list or nav; set it when a page has more than one |
| `id` | `string` | none | ties the tabs to the `TabPanel` whose `tabs` is the same |

`TabItem` is exported from `Tabs.vue`. `count` stands after the label as a plain number of the language,
muted, in the accent colour on the active tab. 0 is shown: it is an answer. `mark` is a dot behind the label with its
meaning in words for a screen reader ("unsaved changes"): something in that tab is not settled.

`TabPanel.vue`: `tabs`, the `id` of the Tabs, and `value`, the active tab; the content is its default slot.
One panel for all tabs, its content changes. It is a stop for Tab, so that a text without a control can be
reached and scrolled.

`tabs.ts`: `useTab(name, values)` is a ref to bind with `v-model`, kept in the address as `?name=value`. The
first value is the plain address, and what is none of them counts as the first. Choosing one replaces the
address: the way back leaves the page instead of going through every tab somebody looked at. `values` may
be a getter.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string` | a tab of the tab list is clicked or reached by arrow, Home or End |

## Keys

| Key | What |
|-----|------|
| Tab | to the active tab, and on into the panel. In a nav of links every link is a stop |
| ArrowLeft, ArrowRight | the tab on that side, selected at once, round at the ends, over disabled ones |
| ArrowUp, ArrowDown | the same where the tabs stand under each other |
| Home, End | the first, the last |

With Alt, Ctrl or Cmd the arrows are the browser's.

## Motion

The line under the words slides to the tab a person chose, `--ui-duration-move`. The content, counts that arrive and the
first render do not move. A strip that has to scroll for a tab that was pressed glides there, not under reduced motion; by key strip and line jump, so that
the focus is always seen.

## Agent

The tab list form is `role="tablist"` with `role="tab"` buttons and `aria-selected`; the routed
form is a `nav` of links with `aria-current="page"` on the active one. Either way the agent finds a
tab by its label and the count is part of its name ("Open 12"). All tabs are in the page, also those out of
sight; the menu of all tabs is a second way to them, with the `mark` in words.

## Gotchas

- In a look with the head of the page in its margin (`paper`, `--ui-header-place`) the views stand under each other,
  their counts at the end of the line. `PageHeader` sets `--ui-tabs-flow: column` around them; nothing is to do.
- The words start on the edge of the box, in one line with the heading above and the content below, and the ground
  that shows under the pointer hangs out by 12 px (`sm` 8). In a box whose edge is its border, give the row that
  much `padding-inline-start`, as `MarkdownEditor` does.
- The line slides only when `modelValue` changes. It stands at once on the first render, for counts
  that arrive and for a new size, and so in a route that mounts its own Tabs for every page: keep one
  Tabs mounted across the pages to see it slide.
- In a look that gives the current tab a ground (`signal`, `--ui-tab-ground`) the box of the first tab stands on the edge
  of the text and not its word (`--ui-tab-hang: 0`), and the ground slides with the line.
- The selected tab differs by its colour, the line and in some looks its ground, never by its weight. A heavier one would widen
  it and move its neighbours at every choice.
- The line is measured (`offsetLeft`, `offsetWidth`), not laid out: a strip in a panel that is not
  shown gets it when it shows. A writing direction switched under a mounted Tabs moves the tabs
  without a size change, so remount it (`:key="locale"`).
- What is typed in a tab lives in the page, above the `TabPanel`: with `v-if` the content of the tab before is gone at
  the press, before a guard of the router could refuse the new address.
- A tab that goes or is shut while it has the focus gives it to the active one, else to the first that can be used. Which
  one is active then is the page's.
- Tabs are not steps: whoever can only go on in one direction needs a Stepper, and nobody has to visit every
  tab to find what is missing. An error in a form over several tabs belongs above them, with a link to its field.
- In the routed form `modelValue` decides the active tab, not the router: vue-router ignores the
  query when it marks links active, so `?status=open` and `?status=closed` would both count as the
  current route. Derive `modelValue` from the route on the page; the routed form never emits.
- Leave out a tab nobody can open, or say in its panel what is missing. `disabled` gives no reason; a
  disabled routed item is an `a` without `href`.
- The strip scrolls, never the page (in a `PageHeader` too). The active tab is scrolled in on mount and for
  every new `modelValue`; for items or a size that changed only if nobody has moved the strip since: a wheel,
  a swipe, or in a nav of links the arrow, Home and End keys. A tap on a tab or the Tab key is no scroll.
- `class` lands on the row around strip and menu, `ui-tabs-row`, which draws the base line. The strip itself
  is `ui-tabs` and fades with everything in it.
