---
name: address
tier: primitive
group: Modules
line: What several pieces share in the query of the address
intent: [url state, query string, sync url, deep link, shareable link, back button, query params, router query, state in the url]
uses: []
livewire: false
status: ready
laws: [jakobs-law, zeigarnik-effect]
---

# address

Search, filters, order, page, period, tab and the open record stand in one address, and each belongs to
another piece. `useAddress()` gives a piece the query and a way to set its own keys beside the others. What
is written in one turn is one navigation: "Clear all" empties three pieces and the way back is one step. A
single file, `ui/address.ts`; `SearchTable`, `FacetFilter`, `RangePicker`, `DetailDrawer` and `useTab` use it.

## When to use it

- A state of a page that a link, a reload and the way back have to bring back: a filter, a view, what is open.

## Use something else when

- The tab: `useTab` of [Tabs](Tabs/Tabs.md).
- The period of a list: `sync-query` of [RangePicker](blocks/RangePicker/RangePicker.md) does it already.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `address.ts` | to change it | how writes are gathered |

Do not load:

| Skip | Why |
|------|-----|
| `address.test.ts` | tests are not copied and not needed to use it |

## useAddress

| Answer | What |
|--------|------|
| `query` | a ref of the query, with what was written already in it, also before the router is through |
| `write(patch, how?)` | sets keys, `undefined` takes one out, the others stay. `how` is `replace`, or `push` for what somebody opened and closes with the way back |
| `moved` | counts up when somebody else changed the address: a link, the way back, the menu, or when a write was refused. For a state that follows from others, like the page of a list, which begins anew with every filter |

`textIn(query, key)` is the first text of a key, or undefined. `patched(query, patch)` is the sum of both, for a link.

```ts
const { query, write } = useAddress()
const status = ref(textIn(query.value, 'status'))
watch(() => textIn(query.value, 'status'), (value) => (status.value = value))
watch(status, (value) => write({ status: value }))
```

## Gotchas

- What a person prefers and nobody else has to see, like the width of a column, belongs into `localStorage`, and a
  record with a page of its own gets a route.
- Both directions are needed: without the first `watch` the link of the menu ("Orders" without a filter) and the
  way back change the address and nothing else.
- A refused navigation (a guard that says no) takes the written keys out of `query` again, and the piece follows.
- On the way to another page `query` stays as it was: the piece does not lose its filters while it fades.
- A `router.replace({ query })` of your own in the same moment is kept, keys and all; with `useAddress` it is one
  navigation instead of two.
- Two pieces with the same key take turns: give the second one a name of its own.
