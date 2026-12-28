---
name: way
tier: primitive
group: Modules
line: The list a record was opened from, as it was left: its order, its rows, its address
intent: [back to the list, return to list, previous next record, list context, record navigation state, remember filters, back link with filters]
uses: []
livewire: false
status: ready
laws: [working-memory, jakobs-law]
---

# way

Somebody filters the list, opens the third row, does what is to be done and wants the fourth. The page of the
record knows neither the filter nor the fourth row; the list has left both here. A single file, `ui/way.ts`:
[SearchTable](blocks/SearchTable/SearchTable.md) writes it with `way="customers"`,
[RecordNav](blocks/RecordNav/RecordNav.md) reads it.

## When to use it

- The way back from a record to its list: `backTo` gives the filters, the order and the page along.
- A list of your own, without SearchTable, whose records have pages.

## Use something else when

- What is open beside the list: `sync-query` of [DetailDrawer](blocks/DetailDrawer/DetailDrawer.md).
- What the list itself keeps in its address: [address](address.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `way.ts` | to change it | how rows join, which page a record stands on |

Do not load:

| Skip | Why |
|------|-----|
| `way.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `backTo(list, usual, id?)` | the address of the list as it was left, `usual` when nobody came from it. With `id` it is the page on which that record stands, and an open preview is that of this one |
| `keepWay(list, way)` | the list says how it stands: `address`, `ids`, `before`, `total`, `size`, `query` |
| `wayOf(list)` | that, or undefined; it follows in a template and a `computed` |
| `joined(way, side, ids)` | the way with the rows read past one end |
| `forgetWays()` | after a sign-out, when another person may sign in at the same tab |

```ts
const back = computed(() => backTo('customers', '/customers', props.id))
```

## Gotchas

- It is a picture of the list, not the list: a record that no longer matches the filter keeps its place in it,
  so that paying an invoice does not lose the next one. Somebody who goes back sees the list as it is now.
- It lives in the tab, in `sessionStorage`: a reload keeps it, a link in a new tab has none.
- It holds ids and what was searched for, no records.
