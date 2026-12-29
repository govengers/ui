---
name: DetailDrawer
tier: block
group: Records
line: One record beside its list, or over it
intent: [quick view, peek, preview, preview pane, row detail, detail drawer, record drawer, detail panel, side panel for a row, previous next record, master detail, edit in the drawer]
uses: [address, beyond, Button, Dialog, EmptyState, Figure, fit, focus, format, Icon, Sheet, shortcuts, Skeleton, submit, Table]
livewire: true
status: ready
laws: [cognitive-load, flow, goal-gradient-effect, working-memory]
---

# DetailDrawer

One record of a list, looked at and changed without leaving the list: its name with the status beside it, the one
or two numbers that count, then what else is known. With the list in its slot the record stands beside it as a
part of the page: nothing is covered, a press on another row or an arrow key shows that one, and the open row is
marked. Where both have no room, or without that slot, it comes over the page in a
[Sheet](../../Sheet/Sheet.md). Previous and next go through the whole list, over its pages too.

## When to use it

- Records are compared, or gone through one after the other: who is on hold, which orders are late.
- A question on the phone: what one record says, and one value of it put right.

```vue
<script setup lang="ts">
const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)
</script>
<template>
  <DetailDrawer v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['customers.item']" sync-query
    :title="(customer) => customer.name" :to="(id: TableKey) => ({ name: 'customers.detail', params: { id } })"
    :figures="(customer) => [{ label: 'Still to pay, net', value: customer.waiting, format: euros }]">
    <template #list>
      <SearchTable ref="list" v-model:open="open" :target="live.customers" :columns="columns" row-key="id" sync-query />
    </template>
    <template #status="{ item }"><Badge v-if="item.status === 'onHold'" variant="warning">On hold</Badge></template>
    <template #default="{ item }"><DescriptionList :items="facts(item)" :columns="1" :save="(key, value) => change(item.id, key, value)" /></template>
    <template #actions="{ item }"><Button data-action="holdCustomer" @click="hold(item)">Put on hold</Button></template>
  </DetailDrawer>
</template>
```

## Use something else when

- Everything about a record, with its related lists: [DetailPage](../../../pages/DetailPage/DetailPage.md).
- Work that goes on in both at once, a mailbox, a desk for approvals: [Panes](../../Panes/Panes.md).
- From the page of one record to that of the next: [RecordNav](../RecordNav/RecordNav.md).
- A panel that shows no record: [Sheet](../../Sheet/Sheet.md).
- Many values are filled in together, with Cancel and Save: [DetailForm](../DetailForm/DetailForm.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `DetailDrawer.vue`, `walk.ts` | to use it: skim; to change it: read | head, keys, address; the steps |
| `DetailBeside.vue` | only when changing how it stands beside the list | its place and its motion |
| `record.ts` | to change what is shown while something is on its way | the read, the row, the one before |
| the cards of `DescriptionList`, `Figure`, `SearchTable` | when filling it | what stands in it, and where the steps come from |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `DetailDrawer.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | required | the open record's id, `null` is closed; `v-model`, the same ref as `v-model:open` of the list |
| `title` | `string \| ((item) => string)` | `ui.details` | what names the record: heading and accessible name |
| `figures` | `(item) => FigureProps[]` | none | at most two, props of [Figure](../../Figure/Figure.md); a number nobody can judge gets a `note` |
| `target` | `LiveTarget<{ id: string }, Item>` | none | the item read, e.g. `live['customers.item']`; read at mount |
| `item` | `Item` | none | the open record as the page has it: all there is without a `target`, and with one what stands there until it has answered. Only if the row has all that the drawer shows |
| `walk` | `Walk` | none | the steps through a list: `walk` of a [SearchTable](../SearchTable/SearchTable.md) |
| `ids` | `(string \| number)[]` | none | in place of `walk`: the rows of a list that is no SearchTable, in their order |
| `gone` | `string` | "Not found" | said when there is no such record: "There is no order SO-9999" |
| `to` | `RouteLocationRaw \| ((id) => RouteLocationRaw)` | none | the page of the record, a link in the head |
| `syncQuery` | `boolean` | `false` | the open record stands in the address as `item`; read once |
| `inline` | `boolean` | `false` | always open in the page flow; docs and previews only |

`Walk` (in `walk.ts`): `{ at, of, left?, elsewhere?, coming?, again?, previous, next, focus? }`. `at` counts from 0 in the whole list, `previous` and `next`
are functions or undefined, `focus` gives the focus to the row. `walkOf(ids, open, go)` makes one from ids.

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `status` | `{ item }` | a `Badge` beside the name; only for what is not the normal case |
| default | `{ item }` | what is known: a [DescriptionList](../../DescriptionList/DescriptionList.md) with `:columns="1"`, whose `edit` and `save` change a value where it stands |
| `actions` | `{ item }` | the foot, in sight also where the panel beside the list ends below the window. With nothing in it for this record there is no foot |
| `list` | `{ beside, stands }` | the list, with its toolbar and its pager. `beside`: from 56rem of its own width a record stands beside it. `stands`: one does, also on its way out: what the list leaves out beside a record, the menus of its rows, comes back when that is false, in one step with the room |

The slots of the record are asked only while there is a record: loading, failed, refused and gone are the drawer's.

The template ref has `beside`, true while there is room for a record beside the list: a page that has just made a record
opens it there.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number \| null` | a step, the address, or `null` on close |
| `close` | none | it is closed, the focus is back |

## Keys

| Key | What |
|-----|------|
| <kbd>J</kbd>, <kbd>K</kbd> | the next and the previous one, from anywhere on the page but a field |
| <kbd>Down</kbd>, <kbd>Up</kbd> | the same, with the focus on the name or in the head; in the list as always, and the drawer goes along |
| <kbd>Escape</kbd> | closes it, an open menu or field first |

Opened with a press or an arrow key the focus stays in the list, and goes along from row to row with every step, also with <kbd>J</kbd>. Opened with <kbd>Enter</kbd> it goes
to the name of the record, and there it is after a step as well, also when it stood on something in the record. Closing
gives it back to the row that was open last, not to the one it began with, and so does the way back from the page of a record.

## Motion

Beside the list it slides in from the end in 200 ms and fades out in 120; the list has its new width at once when it comes, and in one step when it has gone, and no row
moves up or down: a [FilterBar](../../FilterBar/FilterBar.md) over it puts its chips where they have room beside a record, too.
A step with the mouse lets the next record come from its side; with a key it stands there at once. From the lower edge of
a phone the sheet keeps the height of the highest record it has shown, so the button that goes on stays under the finger.

## With livewire

`useLive(target, { id })` runs while the drawer is open, so a closed one holds no subscription. Until the answer for
the next record is there, `item` stands in its place; without `item` the one before stays, for 300 ms at most, then bars.
A change by somebody else shows at once. One that is deleted keeps its name and says that it is gone, and
"next" leads to the one that has come up to its place.

## Agent

Beside the list an `<aside>`, over it a `<dialog>`, both named by the record. "Previous one", "Next one", "Open as a
page" and "Close" are the names of its buttons, a `role="status"` says name and place after a step. Put `data-action` on what is
in `actions`. With `sync-query` a link with `?item=<id>` opens a record over its list.

## Gotchas

- The list gets narrower when a record opens. Give its columns a `from`, so that the least important ones
  go and no row gets a second line. The slot is looked at once, when the piece is made: a list does not come later.
- In a `Page` with `width="fill"` the list and the record are as high as what the page leaves, and the record scrolls in
  itself. The list does so when it can: `height="100%"` of a Table, `--ui-board-h: none` of a Board.
- Rows whose name is a link (`rowTo` of the list): a press anywhere on the row opens it here, Enter and a second press lead to its
  page, and the arrow keys open as they go.
- Opening is a step in the history, going on is none: Back closes it, wherever one has gone. The X takes the same step back,
  but stays on the page of the list a step has turned to, where Back goes to the one it was opened from.
- A step over the edge of a page turns the list's page. In the list the open row stays in sight, also one that an address opens.
- Where nobody knows the place it says "Not among those shown": opened by a link, or after another search. The next one is then
  the first of the rows that are there.
- When the next one stands on another page of the list, its arrow turns after 400 ms; a page that does not come is said in the drawer,
  with Retry, for on a phone the list lies behind it.
- A list that a change takes the record out of (it is no longer "On hold") keeps it open: "No longer in the list".
- While somebody writes in the record it does not go from beside the list over it, or back, however wide the window gets: that
  waits until they have left the field.
- A value that is still in its field when somebody goes on is saved. Refused then, or not valid, a toast says so with what
  was typed. More than one value at a time belongs into a form.
- A press on the record or its foot while the next one is on its way does nothing: it would hit the one before.
- J and K stop where a page has them for something else: the later one wins.
- Without the plugin's pair and with a `target`, it throws at mount (`useLiveConnection`).
