---
name: RecordNav
tier: block
group: Records
line: From a record to the one before and the next, in the order of the list it was opened from
intent: [previous next record, record pager, next customer, step through records, position in list, older newer, prev next, J K keys, 3 of 90]
uses: [Button, Icon, format, shortcuts, way]
livewire: true
status: ready
laws: [flow, working-memory, goal-gradient-effect]
---

# RecordNav

"3 of 90" with two arrows, at the end of the line with the way up. It goes through the list as it was left,
with its search, filters and order, and reads on where the rows that were on screen end. Whoever works
through what is due never goes back to the list for the next one.

## When to use it

- The page of a record that people open from a list, one after the other.

## Use something else when

- A look at each is enough: [DetailDrawer](../DetailDrawer/DetailDrawer.md), without leaving the list.
- Pages of a list: [Pagination](../../Pagination/Pagination.md).
- Steps of one task: [Stepper](../Stepper/Stepper.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `RecordNav.vue` | to use it: skim; to change it: read | the behaviour |
| [way](../../way.md) | for the way back to the list, or a list without SearchTable | what is kept |

Do not load:

| Skip | Why |
|------|-----|
| `RecordNav.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `of` | `string` | required | the name the list goes by: the `way` of its SearchTable |
| `id` | `string` | required | the record of this page |
| `to` | `(id: string) => RouteLocationRaw` | required | the page of a record |
| `target` | `LiveTarget<Query, ListResponse<Item>>` | none | the list read, `live.customers`: it goes on past the rows that were on screen. Without it these are all |

## Recipe

```vue
<!-- the list -->
<SearchTable :target="live.customers" way="customers" :row-to="(row) => `/customers/${row.id}`" … />
<!-- the record -->
<PageHeader :title="customer.name" :back="backTo('customers', '/customers', id)" back-label="Customers">
  <template #nav><RecordNav of="customers" :id="id" :target="live.customers" :to="(other) => `/customers/${other}`" /></template>
</PageHeader>
```

## Keys

<kbd>J</kbd> goes to the next one, <kbd>K</kbd> to the one before, as in a mailbox; both stand in the tooltips
and in the overview of the shortcuts. The focus stays on the arrow, so <kbd>Enter</kbd> goes on.

## Texts

`ui.recordNav`, `ui.positionOf`, `ui.previous`, `ui.next`, `ui.shortcutsRecord`.

## With livewire

One `connection.query` when the first or the last row it knows is reached, no subscription. It asks for a page of
known rows with the new ones: when some have left the list since, the others moved up and none is skipped.

## Agent

A `<nav>` "Records of the list" with two links, "Previous" and "Next". At an end the link is `aria-disabled`.

## Gotchas

- Opened by a link, the search or a notification the record has no list: then nothing is there, and the header
  looks as it does without it.
- The order is that of the moment the list was left. A record that was paid keeps its place, one that was deleted
  answers `not_found` on its page.
- Every step is a page of its own in the history: the way back goes to the record before.
- The page of the record stays the same component with another `id`: what it holds, a draft or an open dialog, has to
  begin anew with it (`:key="id"` on the part that holds it).
- A `mode="cursor"` list whose read takes no `offset` has only the rows that were loaded: leave `target` out.
