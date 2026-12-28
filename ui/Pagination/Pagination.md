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
and in a narrow panel the page stands between the arrows and opens the way to any other. Without a total (`cursor`) only previous and next are left.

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
| `PageJump.vue`, `PageSize.vue` | only to change the panel for any page or the choice of rows | copy them along, the piece needs them |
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
| `capped` | `boolean` | `false` | offset: the server stopped counting at `total` (livewire's `CountCap`): "26–50 of 1,000+", past it only the range, no last page, and Next always leads on |
| `pageSizes` | `readonly number[]` | `[25, 50, 100]` | offset: the choices; a `pageSize` not in the list is added. The choice is there only where there is more than one, and `total` is more than the smallest |
| `noun` | `string` | none | offset: what is counted, in the form that fits `total`: `t('customers.noun', total)` |
| `to` | `(page: number) => RouteLocationRaw` | none | offset: the pages are links that open in a new tab, too, and `update:page` is not emitted for them; the page reads `page` from the route |
| `loading` | `boolean` | `false` | the page asked for is on its way: the range stays that of the rows still there, and after 400 ms the arrow that was pressed says so |
| `error` | `boolean` | `false` | the page asked for did not come: the pager goes back to the page whose rows are still there, so the next press on the same arrow emits the same page again. Read it again then, `v-model` alone would not |
| `hasPrevious`, `hasNext` | `boolean` | `false` | cursor: disable the arrows at the ends |
| `label` | `string` | none | cursor: text at the start, "Messages 26–50". It is the live region that says that other rows have come: change it with the rows |

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:page` | `number` | offset: a page was asked for, or the page size changed |
| `update:pageSize` | `number` | offset: another number of rows per page |
| `previous`, `next` | none | cursor: the arrows |

A page size change emits `update:pageSize` and then `update:page` with the page that still shows
the first row of the page that was asked for last, so the list never lands past its end.

## What has room

By its own width, not the window's. From 46rem on: the range, the rows per page, the numbers between the arrows.
Below: the range and "4 of 257" between the arrows; it is a button, and behind it are the field for any page
and the rows per page. One page is only the count, "40 customers", with the rows per page where they change something.

## Agent

The root is `<nav>` named "Pagination", with a `noun` "Pagination, invoices", or as the `aria-label` you give it (by
cursor, where a page has several lists); `aria-busy` while `loading`. The buttons are named Previous, Next,
"Page 12" and "Go to page" (on a phone "Page 12 of 52, Go to page"), the current page has `aria-current="page"`, the choice
is "Rows per page". The range is a
live region. Paging is navigation, not a mutation: no `data-action`.

## Gotchas

- The page owns the data: Pagination never fetches. With livewire, put `page` and `pageSize` in
  the read's params and the URL query, so a reload and the agent land on the same page.
- After Next the person stands at the end of the new page. After a press the list scrolls its head into view, if that is
  above the screen; by key it stays, for a focus out of sight is none. `SearchTable` does both, Pagination does not know
  the list.
- `loading` does not shut the arrows at once: whoever wants page 5 presses three times without waiting. The
  read has to drop answers that come too late (livewire's `useLiveList` does).
- A page beyond the last, because rows have gone, is not corrected: step back where the data is, as `SearchTable`
  does. Until then the pager gives the count alone, no page is the current one, and Previous leads to the last.
- With `capped` the page after the last has no rows: whoever shows the list steps back, and gives the `total` it then
  knows. `SearchTable` does both with its `countCap`.
- A page may be typed as it is drawn: 1.284, 1,284 and 1 284 are the same, and a language's own digits count.
- With `to` an arrow at an end is a link that is `aria-disabled`: it keeps the focus of whoever has just pressed it.
- In cursor mode `page`, `pageSize` and `total` are ignored.
- Pages in the query: hand `to` a location with the rest of the query in it, or filters are lost with every page.
