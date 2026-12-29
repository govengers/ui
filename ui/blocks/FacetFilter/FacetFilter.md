---
name: FacetFilter
tier: block
group: Lists
line: Narrows a list by values with live counts, times and amounts
intent: [filter chips, faceted search, url filter, facet filter, filter, filters, filter bar, add filter, live counts, filter panel, checkbox filter, date filter, amount filter, price range, FacetPanel]
uses: [address, Button, Checkbox, DateField, dates, Field, FilterBar, focus, format, Icon, listbox, now, NumberField, OptionList, Popover, RangePicker, Skeleton]
livewire: true
status: ready
laws: [choice-overload, hicks-law, law-of-common-region, teslers-law, working-memory, zeigarnik-effect]
---

# FacetFilter

One button opens everything a list can be narrowed by (D31): the facets at the left, at the right the values of
one to tick, each with how many rows it would bring, and at the foot how many rows are left, for the menu lies on the list. A facet can also be a time or an amount, with quick choices and two
fields. What is set stands beside the button as chips, "Status is Active or On hold": a press on the words changes it,
the cross takes it away, from two on "Clear all" takes all. OR inside a facet, AND across facets, "Exclude these" for
everything but the ticked.

It stands in a [FilterBar](../../FilterBar/FilterBar.md), that of a [SearchTable](../SearchTable/SearchTable.md) or its
own. In a narrow one each facet is a row of the sheet with its own page; one facet alone gives the button its name and
opens at once. `FacetPanel.vue` shows the `short` facets open beside a list instead, for a wide screen.

## When to use it

- Narrowing a list by several properties at once: state, country, owner, created, revenue.
- With `syncQuery` the filter stands in the address: a link brings the same list, and it is still there on the way back from another page. One filter
  more is no step in the history.

## Use something else when

- One fixed set of views: [Tabs](../../Tabs/Tabs.md) with counts.
- A report that always has a period, with its comparison: [RangePicker](../RangePicker/RangePicker.md).
- Free text: the search of [SearchTable](../SearchTable/SearchTable.md).
- Fewer columns instead of fewer rows: [ColumnsPicker](../ColumnsPicker/ColumnsPicker.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `facets.ts` | always | the definitions, the clauses, the filter document |
| `FacetFilter.vue`, `FacetControl.vue`, `FacetMenu.vue`, `FacetPane.vue`, `FacetTicks.vue`, `FacetSpan.vue`, `FacetFailed.vue`, `FacetPanel.vue`, `useFacetValues.ts` | to change it | the button and chips, the menu, one facet, its values or its span, what did not come, the panel, the counts |
| the card of `FilterBar` | when it stands in a bar of your own | where chips and rows go |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `FacetFilter.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `facets` | `FacetDefinition[]` | required | what can be asked for, in this order. One facet alone gives the button its name |
| `modelValue` | `FacetClause[]` | required | v-model; what is set, in the order it was set |
| `distinct` | a distinct read | none | the resource's `live['<resource>.distinct']`; without it the values have no counts and have to be given |
| `facetsRead` | a facets read | none | one read answering `{ [key]: DistinctValue[] }`; wins over `distinct` |
| `baseFilter` | `FilterDocument` | none | a tab's or page's fixed clauses, ANDed into the counts, never a chip |
| `search` | `string` | none | the page's search text, merged into the counts |
| `total`, `noun` | `number`, `string` | none | how many rows the list has now and what they are, in the form that fits the number: "38 customers", at the foot of the menu. A SearchTable around it says it by itself |
| `old` | `boolean` | `false` | `total` belongs to the question before, `stale` of a live list: it pales until its own is there |
| `syncQuery` | `boolean` | `false` | in the address and from it: `?status=active,onHold`, `?tags.not=trial`, `?created=thisMonth`, `?revenue=1000..5000`, `?owner=%none`. The keys of its facets are its own there: a page takes others for what else it keeps in the address |

`FacetDefinition` (from `facets.ts`):

| Key | What |
|-----|------|
| `key`, `label` | the field, and its name |
| `type` | `values` (the default), `date`, `number` |
| `values` | `{ value, label, icon?, tone?, avatar? }[]` in their order; without them the values come from the counts read |
| `labelOf(value)` | the words of a value that is an id or a code, or `{ label, avatar, icon, tone }` |
| `none` | what it is called when a row has no value, "Nobody", "No tags": it stands first and can be ticked like one (`isNull`, for a list `isEmpty`). With it "is not Jonas" keeps the rows of nobody, which a database leaves out |
| `array` | the field is a list: "is" becomes `hasAny`, "is not" `not hasAny` |
| `presets` | `date`: the quick choices, by the names of RangePicker's `range.ts` |
| `ranges`, `format`, `unit`, `digits` | `number`: `{ from?, to? }[]` as quick choices, how an amount is written, what stands behind it in the fields, how many digits after the point can be typed there (none) |
| `short` | it stands in a `FacetPanel` |

`FacetClause`: `{ key, values, negate?, days?, numbers? }`; `values` is empty for a time and an amount, and holds `noValue` for the rows without one. `facets.ts` also
exports what a page needs around the block: `toFilterDocument(clauses, { base, search, facets })` (the list's filter
document), `documentWithout(clauses, key, options)`, `chipText(facet, clause, t, locale)`, `withClause(clauses, clause)`,
`isSet(clause)`, `toQuery(clauses)`, `fromQuery(query, facets, firstWeekday(locale))`, `patchOf(clauses, facets)`, `withQuery(query, clauses, facets)`.

`FacetPanel` takes the same props except `syncQuery`, `total`, `noun` and `old` and the same v-model. It shows the first six values of a facet and
every ticked one, the rest behind "Show 4 more", and says when values are on their way, did not come or are none; its Clear takes away only its own facets.

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `FacetClause[]` | a value ticked, a span chosen, a chip removed, Clear, the address with `syncQuery`, and at midnight for "This month" |

## Exposes

`open(key?)`: opens the filters, inside a facet if one is named (a keyboard shortcut, the agent).

## With livewire

The block never builds the list's filter; the page does, from the same clauses:

```ts
const clauses = ref<FacetClause[]>([])
const list = useLiveList(live.customers, { limit: 25 })
watchEffect(() => { list.filter.value = toFilterDocument(clauses.value, { facets, base, search: search.value }) as CustomersFilter })
```

```vue
<FacetFilter v-model="clauses" :facets="facets" :distinct="live['customers.distinct']" :base-filter="base" :search="search" sync-query />
```

- `distinct`: a live distinct read for the facet somebody looks at, under the document without that facet's own
  clauses, so a count shows what ticking the value would yield (D31). It ends when the menu closes; the last counts stand
  there when it opens again. A facet with `array` gets no read: livewire's distinct refuses list fields; give it
  `values`, it shows no counts.
- `facetsRead`: one read under the whole document; the server counts each facet without its own clauses (the demo's
  `live.customerFacets`). Use it when the app declares one.
- The cast to the generated filter type is the page's: the block knows fields only as strings.
- Counts on their way pale after a moment. Those that do not come are said under the values, which can be ticked all the same and have no
  numbers then: those of the question before would be wrong.

## Keys

| Keys | What |
|------|------|
| `Enter` on the button | opens at the facet that was looked at last; on the words of a chip, in its values |
| `Up`, `Down`, `Home`, `End` | the facet before, the next one |
| `Right` | into its values; `Tab` goes there, too, and on to "Exclude these" and Clear, which are there once something is set |
| `Up`, `Down`, letters, `Space`, `Enter` | in the values: go, jump, tick. With more than seven a search has the focus |
| `Escape` | empties the search of the values, else closes |

## Motion

The menu grows out of its button, a page of the sheet comes from its side and so does the way back. Menu and sheet keep their height
whichever facet is looked at; values that are read only then fade in where their room was. Values, chips and counts change in place.

## Texts

`ui.filters`, `ui.excludeThese`, `ui.clear`, `ui.is`, `ui.isNot`, `ui.andMore`, `ui.atLeast`, `ui.atMost`, `ui.timeToTime`,
`ui.from`, `ui.to`, `ui.showMore`, `ui.countsFailed`, `ui.valuesFailed`, `ui.noOptions`, `ui.loading`, `ui.resultCount`, `ui.retry`, and those of RangePicker for the names of a time.

## Agent

The button is `data-action="filter"`; chips, facets and rows carry `data-facet="<key>"`, values `data-value`. A chip is named
by its sentence. Clauses are plain data: an agent sets the v-model or the address instead of clicking.

## Gotchas

- The menu is as high as its highest facet and takes a facet for a long one while nobody knows its values: with `values` for a short one it
  is no higher than it has to be.
- Values never move: a fixed enumeration keeps its order, read values sort by label, and a value once seen stays at 0
  while the counts change. In a list with a search the ticked ones stand on top when it opens.
- Without `values`, a distinct read names only values with rows under the other facets. Give a `short` facet its `values`.
- With `syncQuery` no facet is keyed `search`, `sort`, `page`, `size` or `item`: a [SearchTable](../SearchTable/SearchTable.md) and a
  [DetailDrawer](../DetailDrawer/DetailDrawer.md) have them, and a record that is opened would filter its own list. The console says so while
  you develop. The other way round the key of a facet is its own: a page that keeps something else in the address under it loses that.
- With `syncQuery` the address wins on load when it names a facet; one without means the initial v-model, which is
  written only once somebody changes it.
- The chip reads "or" between values (`Intl.ListFormat`), which is what OR inside a facet means.
- A row without a value brings none of the values and, without `none`, nobody hears of it: say `none` wherever a field may be empty.
- A day is taken whole, and both ends of an amount belong to it. Typed the wrong way round they change places, but only
  when somebody has left both fields: from "1,000 to 5,000" the way to "6,000 to 8,000" goes by "6,000 to 5,000".
- "Exclude these" holds while the last value is taken out and another ticked, also by way of another facet, until the menu closes.
