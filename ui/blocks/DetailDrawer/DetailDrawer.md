---
name: DetailDrawer
tier: block
group: Records
line: A look at one record of a list: beside it where there is room, over it where there is not
intent: [quick view, preview, preview pane, row detail, detail drawer, record drawer, detail panel, side panel for a row, peek, previous next record]
uses: [Sheet, Dialog, Button, Icon, Table, address, focus]
livewire: true
status: ready
laws: [cognitive-load, flow, goal-gradient-effect, working-memory]
---

# DetailDrawer

What a row cannot say, without leaving the list. With the list in its slot the record stands beside it as a
part of the page: nothing is covered, and the arrow keys go on through the rows. Where both have no room,
or without that slot, the record comes over the page in a [Sheet](../../Sheet/Sheet.md) with
"3 of 25", previous and next.

## When to use it

- Going through the rows of a list one after the other: who is this, what do they owe.
- The page of the record is one press away, in the title.

## Use something else when

- Everything about a record, with its related lists: [DetailPage](../../../pages/DetailPage/DetailPage.md).
- Work that goes on in both at once, a mailbox, a desk for approvals: [Panes](../../Panes/Panes.md).
- A panel that shows no record: [Sheet](../../Sheet/Sheet.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `DetailDrawer.vue` | to use it: skim; to change it: read | the behaviour |
| `DetailBeside.vue` | only when changing how it stands beside the list | its place and its motion |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `DetailDrawer.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | required | the open record's id, `null` is closed; use `v-model` |
| `ids` | `(string \| number)[]` | required | the rows on screen in order (SearchTable's `rows` event) |
| `title` | `string` | "Details" | heading and accessible name: the name of the record |
| `to` | `RouteLocationRaw` | none | the page of the record; the title is a link to it |
| `item` | `Item` | none | the record, when the list has all that is shown |
| `target` | `LiveTarget<{ id: string }, Item>` | none | the item read, e.g. `live['customers.item']`; read at mount |
| `syncQuery` | `boolean` | `false` | the open record stands in the address as `?item=<id>`, both ways |
| `inline` | `boolean` | `false` | always open in the page flow, no backdrop; docs and previews only |

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| default | `{ item, loading, error }` | the record's fields; `error` is the refusal of the live read |
| `list` | `{ beside }` | the list, with its toolbar and its pager. `beside` is true while a record stands beside it, from 54rem of its own width |
| `actions` | | the foot: one or two Buttons |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number \| null` | previous, next, the arrow keys, or `null` on close |
| `close` | none | X, Escape, and over the page a press beside it |

## Recipes

A row is the current one where the record stands beside the list; where it does not, a press leads to its page:

```vue
<DetailDrawer v-model="open" :ids="rows.map((row) => row.id)" :item="shown" :title="shown?.name" :to="`/customers/${open}`" sync-query>
  <template #list="{ beside }">
    <SearchTable :current="beside ? open : undefined" :row-to="(row) => `/customers/${row.id}`"
      @update:current="(id) => (open = id ?? null)" @rows="(now) => (rows = now)" … />
  </template>
  <template #default="{ item }"><CustomerPreview v-if="item" :customer="item" /></template>
</DetailDrawer>
```

## Keys

| Key | What |
|-----|------|
| Up, Down on a row | the record of the next row; that is Table's `current` |
| Enter, a double press on a row | its page, by `rowTo` |
| Left, Right with the focus in the record | previous and next, also over the page |
| Escape | closes it, from the row as well; from inside the focus goes back to the row |

A field, a menu and a dialog keep their own keys.

## Motion

Beside the list it slides in from the end in 200 ms and fades out in 120; the list has its new width at once.
Another record is there without a way. Over the page it moves as a Sheet does. Reduced motion fades.

## With livewire

With `target` it runs `useLive(target, { id })` in an effect scope that starts when it opens and stops when
it closes, so a closed drawer holds no subscription. Stepping changes the parameters: `useLive` keeps the
record before until the next one arrives, so the body never flashes. A record deleted while open answers
`not_found` in `error`. With `item` alone there is no read at all: the row is live already.

## Agent

Beside the list an `<aside>`, over it a `<dialog>`, both named by the title. Previous and Next are
disabled at the ends. Put `data-action` on Buttons in the `actions` slot.

## Gotchas

- Without the plugin's pair and with a `target`, the drawer throws at mount (`useLiveConnection`).
- `ids` hold the same type as `modelValue`; livewire ids are strings. An id from the address is matched
  by its text.
- An id that left the screen keeps the drawer open; the position and the arrows are off until `ids` hold it
  again. Set the model to `null` when the page has no record for it.
- The list gets narrower when a record opens. Give its columns a `from`, so that the least important ones
  go and no row gets a second line.
- The slot is looked at once, when the piece is made: a list does not come later.
