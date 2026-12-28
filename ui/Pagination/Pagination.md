---
name: Pagination
tier: primitive
group: Lists
line: What a list shows of how many, and the pages of it by number, or previous and next without a total
intent: [rows per page, cursor pagination, load more, pagination, pager, page size, page numbers, go to page, next page, previous page]
uses: [Button, Field, Icon, Input, Popover, Select, format]
livewire: false
status: ready
laws: [choice-overload]
---

# Pagination

The one pager under a list. It says what is shown ("26–50 of 1,284 customers") and leads through the
pages: previous and next, the first, the last and the ones around, and any other by its number behind the
gap. There are always seven places of one width, so Next stays under the pointer from page to page. On a phone
and in a narrow panel it is one line of range and arrows. Without a total (`cursor`) only previous and next are left.

## When to use it

- Under a list that is loaded page by page: `offset` where the total is known, `cursor` where not.

## Use something else when

- A live list: [SearchTable](../blocks/SearchTable/SearchTable.md) brings the pager with it.
- From one record to the next: [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).
- A list that is always short: [Table](../Table/Table.md) alone.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Pagination.vue` | to use it: skim; to change it: read | the behaviour |
| `pages.ts` | only when changing which pages are offered | copy it along, the piece needs it |
| the cards of `Select`, `Popover`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Pagination.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<Pagination v-model:page="page" v-model:page-size="size" :total="total" :noun="t('customers.noun', total)" :loading="loading" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `mode` | `offset \| cursor` | `offset` | |
| `page` | `number` | `1` | offset: 1-based; use `v-model:page` |
| `pageSize` | `number` | `25` | offset: use `v-model:page-size` |
| `total` | `number` | `0` | offset: the number of rows in the whole list. At 0 nothing is drawn: the empty state of the list says it |
| `pageSizes` | `readonly number[]` | `[25, 50, 100]` | offset: the choices; a `pageSize` not in the list is added. The choice is there only where `total` is more than the smallest |
| `noun` | `string` | none | offset: what is counted, in the form that fits `total`: `t('customers.noun', total)` |
| `to` | `(page: number) => RouteLocationRaw` | none | offset: the pages are links that open in a new tab, too, and `update:page` is not emitted for them; the page reads `page` from the route |
| `loading` | `boolean` | `false` | the page asked for is on its way: the range stays that of the rows still there, and after 400 ms the arrow that was pressed says so |
| `hasPrevious`, `hasNext` | `boolean` | `false` | cursor: disable the arrows at the ends |
| `label` | `string` | none | cursor: text at the start, e.g. "25 of many" |

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:page` | `number` | offset: a page was asked for, or the page size changed |
| `update:pageSize` | `number` | offset: another number of rows per page |
| `previous`, `next` | none | cursor: the arrows |

A page size change emits `update:pageSize` and then `update:page` with the page that still shows
the first row that was visible, so the list never lands past its end.

## What has room

By its own width, not the window's: up to 34rem the range, previous and next; up to 46rem the numbers, too; from
there on also the rows per page. One page is only the count, "40 customers".

## Agent

The root is `<nav aria-label="Pagination">`, `aria-busy` while `loading`. The buttons are named Previous, Next,
"Page 12" and "Go to page", the current page has `aria-current="page"`, the choice is "Rows per page". The range is a
live region. Paging is navigation, not a mutation: no `data-action`.

## Gotchas

- The page owns the data: Pagination never fetches. With livewire, put `page` and `pageSize` in
  the read's params and the URL query, so a reload and the agent land on the same page.
- After Next the person stands at the end of the new page. The list scrolls its head into view, if that is
  above the screen, and leaves the focus on the button; Pagination does not know the list.
- `loading` does not shut the arrows at once: whoever wants page 5 presses three times without waiting. The
  read has to drop answers that come too late (livewire's `useLiveList` does).
- A page beyond the last is not corrected: rows may have gone. Step back where the data is.
- In cursor mode `page`, `pageSize` and `total` are ignored.
- Pages in the query: hand `to` a location with the rest of the query in it, or filters are lost with every page.
