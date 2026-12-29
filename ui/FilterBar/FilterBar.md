---
name: FilterBar
tier: primitive
group: Lists
line: The row over a list: search, filters and tools
intent: [toolbar, list toolbar, filter bar, filter and sort, sort sheet, applied filters, filter chips, clear all, data table toolbar, FilterRow, FilterChip]
uses: [Badge, Button, fit, format, Icon, Input, OptionList, SegmentedControl, Sheet]
livewire: false
status: ready
laws: [fittss-law, law-of-common-region, hicks-law, working-memory]
---

# FilterBar

One row over a list: the search, what narrows it as chips that go one by one or all at once, and at the end the
tools of the view. The chips stand in the row while all of them have room, else all of them in a line of their own under
it: neither the search nor a button gives way for a chip. In the list of a [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md)
it counts with the room that is left beside a record, so the list does not go down when one opens. Where its own box is narrower than 34rem, a search and one button are left. The button opens a
sheet with the order, each filter and each tool as a row; a row leads to its own page in the same sheet and back, and
the foot says how many records are left. The chips stay under the search and wrap; from the fourth on they are behind
"2 more", which opens the sheet.

What stands in the bar is mounted once and moves into the sheet, so a filter keeps what it holds when a tablet is turned.

## When to use it

- Over a list, a board or tiles that people search and narrow. [SearchTable](../blocks/SearchTable/SearchTable.md) and
  [FacetFilter](../blocks/FacetFilter/FacetFilter.md) bring it themselves.

## Use something else when

- The actions of the page: [PageHeader](../PageHeader/PageHeader.md).
- What to do with the ticked rows: the `bulk` slot of [Table](../Table/Table.md), whose bar takes the place of this one.
- Fixed views of the list: [Tabs](../Tabs/Tabs.md) above it.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `FilterRow.vue`, `FilterChip.vue`, `bar.ts` | a piece of your own has to stand in the bar | what it says to the bar |
| `FilterBar.vue`, `FilterOrder.vue` | to change it | the sheet, the order |

Do not load:

| Skip | Why |
|------|-----|
| `FilterBar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `search` | `string` | `''` | `v-model:search`, with every key |
| `searchable` | `boolean` | `false` | |
| `searchLabel` | `string` | `ui.search` | name and placeholder: "Search customers" |
| `order` | `{ key, direction } \| null` | `null` | `v-model:order`, the `sort` of [Table](../Table/Table.md) |
| `orderBy` | `{ key, label, sortable?, words? }[]` | none | the columns; one with `sortable: false` is left out. `words` are its two ways, `['Oldest first', 'Newest first']`, else "Ascending" and "Descending" (`orderWords` of Table makes them from a column). Shown in the sheet only: a wide table has heads to press |
| `total` | `number \| null` | none | how many records are left, for the button that closes the sheet. Without it, or when it is not known, `null`: "Done" |
| `noun` | `string` | none | what is counted, in the form that fits `total`, as Pagination's: "Show 38 customers". Without it "Show 38 results" |
| `old` | `boolean` | `false` | `total` belongs to the question before: it pales until its own is there |
| `only` | `{ id, name }` | none | the one `FilterRow` in it, by its `id`: a narrow bar calls its button "Status" and opens that at once, not a list of one |

## Slots

| Slot | Content |
|------|---------|
| default | what narrows the list: a [FacetFilter](../blocks/FacetFilter/FacetFilter.md), a [RangePicker](../blocks/RangePicker/RangePicker.md) |
| `end` | the tools of the view, at the end of the row: a [ColumnsPicker](../blocks/ColumnsPicker/ColumnsPicker.md), list or board |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:search` | `string` | with every key |
| `update:order` | `{ key, direction }` | another column or the other way round was chosen in the sheet |
| `clear` | none | "Clear all" was pressed. What stands in the bar with `join` is empty by then; the page empties the rest |

## Exposes

`words`, what narrows the list, one sentence each, for the `filters` of [EmptyState](../EmptyState/EmptyState.md);
`clear()`, the same as "Clear all"; `focus()`, to the button that opens the filters.

## A piece of your own in the bar

What knows nothing of the bar stands in the sheet as it is. To be a row there, and to be counted and cleared with the
others:

```vue
<script setup lang="ts">
const bar = useFilterBar()! // from bar.ts
bar.join({ words: () => (mine.value ? ['Only mine'] : []), clear: () => (mine.value = false) })
</script>
<template>
  <FilterRow v-if="bar.narrow.value" name="Whose" :value="mine ? 'Only mine' : ''" set><MyChoice v-model="mine" /></FilterRow>
  <MyButton v-else v-model="mine" />
  <Teleport v-if="bar.chips.value" :to="bar.chips.value">
    <FilterChip v-if="mine" name="Whose" words="is mine" @open="bar.open()" @remove="mine = false" />
  </Teleport>
</template>
```

- `FilterRow`: `name`, `value`, `set` (chosen by the person, it stands out), `tool` (it narrows nothing: its page is closed with "Done"), `id` (for `only`), the page as its default slot, `open()`.
- `FilterChip`: `name`, `words`, `title` (all of it where the words are shortened), `open` and `remove`.
- `bar.narrow`, `bar.chips`, `bar.page`, `bar.order` (what the list is in the order of), `bar.open(page?)`, `bar.back()`, `bar.join(…)`, `bar.focus()`.

## Keys

| Keys | What |
|------|------|
| `Tab` | search, filters, each chip (its words, its cross), "Clear all", the tools |
| `Escape` | closes the sheet |

A chip that is taken away gives the focus to the next one, the last one to the button of the filters. In the sheet, Back
gives it to the row it came from.

## Motion

A page of the sheet comes in from its side, and so does the list on the way back (`.ui-turn`). On a phone the sheet has one height for all of
them, `--ui-filter-page-h`: a longer page is scrolled in it, and nothing it opens moves its top or its foot. Chips come and go at once: the list under them moves enough.

## Texts

`ui.filterAndSort`, `ui.filters`, `ui.sortBy`, `ui.sortAscending`, `ui.sortDescending`, `ui.clearAll`, `ui.showWhat`,
`ui.showResults`, `ui.done`, `ui.back`, `ui.remove`, `ui.search`.

## Agent

The button of the filters is `data-action="filter"` on every width, the search `name="search"`. The bar is a landmark
(`role="search"`). A chip is named by its whole sentence.

## Gotchas

- "Clear all" stands beside two chips or more; one chip has its cross.
- It goes by its own width, not by the screen: beside an open panel a list on a laptop has the narrow bar. Its button gives up its words
  where those of the search would be cut beside them.
- On paper it says what was searched for and the filters that are on, without anything to press.
- The bar holds no filter: `search` and `order` are the page's, the rest belongs to what stands in it.
