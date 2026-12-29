---
name: DescriptionList
tier: primitive
group: Surfaces
line: Names and their values, to read, to copy and to change in place
intent: [key value, properties, facts, details list, definition list, inline edit, summary list, description list]
uses: [Button, CopyButton, Field, Icon, Input, Skeleton, Textarea, Toast, ValuePicker, changed, listbox, submit]
livewire: false
status: ready
laws: [law-of-proximity, chunking, law-of-similarity]
---

# DescriptionList

Names and their values, in as many columns as its own width has room for. The name stands beside its
value, in a narrow box above it. A missing value is said in words. A value can be copied, and changed
where it stands.

## When to use it

- What is known about one record: a customer, a machine, an order.
- A few key facts side by side above a text (`stacked`).
- Records that are mostly read and now and then corrected in one value (`edit`).

## Use something else when

- The same facts of many records: [Table](../Table/Table.md).
- Everything is filled in together: [DetailForm](../blocks/DetailForm/DetailForm.md) or [LiveForm](../blocks/LiveForm/LiveForm.md).
- One value that is changed all day, in a table or a bar: [ValuePicker](../ValuePicker/ValuePicker.md) alone.
- One number that counts: [Figure](../Figure/Figure.md).
- Two or three facts under the title of a page: `facts` of [PageHeader](../PageHeader/PageHeader.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `DescriptionList.vue` | to use it: skim; to change it: read | the columns |
| `DescriptionValue.vue`, `DescriptionEditor.vue`, `DescriptionChoice.vue`, `saving.ts` | only to change copying or editing | one value, the field and the list in its place, how it is sent |

Do not load:

| Skip | Why |
|------|-----|
| `DescriptionList.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `Description[]` | required | in the order they are read: along the row, then down |
| `columns` | `1 \| 2 \| 3` | `2` | at most. A column is at least 23rem wide, 27rem with something to copy or change, 10rem when `stacked` |
| `stacked` | `boolean` | `false` | the name above its value, also where there is room |
| `beside` | `boolean` | `false` | for a side pane: names 6rem wide that stay beside their values down to a width of 16.75rem, a pane of 20rem in every look, where they would stand above them otherwise |
| `loading` | `boolean` | `false` | values that are `undefined` are bars; what is known stays |
| `save` | `(key: string, value: string) => Promise<unknown>` | none | saves one value; without it nothing can be changed |
| `record` | `string \| number` | none | the id of what this is about. Give it wherever the same list shows one record after the other: a field that is open closes with its record and its text is never saved to the next one; what was refused is there again on the way back |
| `of` | `string` | none | whose values they are, "Café Lindgrün": a toast about one that was not saved names it, for by then another record may stand there |

### `Description`

| Field | Type | Notes |
|-------|------|-------|
| `key`, `label` | `string` | `key` also names the slots and the field |
| `value` | `string \| number \| null` | as a person reads it: format money and dates before. Missing are `undefined`, `null` and `''`; 0 is a value |
| `empty` | `string` | the words for a missing value, "No certificate yet"; else "Not set" |
| `to`, `href` | route, `string` | the value is a link: a person, a phone number, an address |
| `copy` | `boolean \| string` | a button that copies the value, or this text: an IBAN without its spaces |
| `edit` | `boolean \| DescriptionEdit` | it can be changed here |
| `wide` | `boolean` | over the whole width: a note |

### `DescriptionEdit`

| Field | Type | Notes |
|-------|------|-------|
| `value` | `string \| number` | what stands in the field when that is not what is shown: 5000 for "€5,000" |
| `type` | `text \| email \| tel \| url` | what the browser checks, and the keyboard of a phone |
| `options` | `ListOption[]` | one of these, in a [ValuePicker](../ValuePicker/ValuePicker.md); `value` is that of the option that is shown. `required` takes away the row that empties it |
| `multiline` | `boolean` | several lines; Ctrl or Cmd with Enter saves |
| `required` | `boolean` | cannot be emptied |
| `limit` | `number` | most characters, counted under the field |

## Slots

| Slot | Content |
|------|---------|
| `value-<key>` | in place of the text while there is a value: a Badge, a Meter. Scope `{ item }`. Give `value` too, it says whether there is one |
| `edit-<key>` | a control of your own: a DateField, a Combobox. Scope `{ value, update, busy }`, the value as text; give `busy` to its `readonly` |

## Recipes

```vue
<script setup lang="ts">
const facts = computed((): Description[] => [
  { key: 'iban', label: 'IBAN', value: grouped(customer.iban), copy: customer.iban },
  { key: 'phone', label: 'Phone', value: customer.phone, href: `tel:${customer.phone}`, edit: { type: 'tel' } },
  { key: 'limit', label: 'Credit limit', value: money(customer.limit), edit: { value: customer.limit } },
])
const save = (key: string, value: string) => update(customer.id, { [key]: key === 'limit' ? Number(value) : value })
</script>
<template>
  <DescriptionList :items="facts" :record="customer.id" :save="save" />
</template>
```

`save` rejects when it failed. An error with `fields: { [key]: 'Whole euros, without a sign.' }` says that under
the field; any other is put into a sentence by `errorText` of [submit](../submit.md).

## Keys

<kbd>Tab</kbd> comes to the link, then to copy and change. In the field <kbd>Enter</kbd> saves,
<kbd>Escape</kbd> puts back what was there; in several lines it is <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> with
<kbd>Enter</kbd>. Afterwards the focus is on the pencil again.

Leaving the field saves too, and only when something was changed. A field that was refused stays open and
says why; it does not take the focus back, and it is still there, with the reason, when somebody went to the next `record` and
came back. It is not sent once more before something is changed. When the list goes with something in an open field, or a value is
refused after it, a [toast](../Toast/Toast.md) says what was not saved; a list without a `record` saves what can be saved. When
somebody else changes the value while it is typed, the field says to what: Enter or the tick replace that, leaving the field does not. A value with `options` has the keys of the ValuePicker: what is
taken stands there at once, and the old one is back when it was refused.

## Motion

A value fades in over the bar somebody saw; what was known already stays. A value the person changed is tinted for a moment, and so is one whose name comes with it, a note where there was none. The field
takes the place of the text without a way: the text in it stands where it stood.

## Texts

`ui.noValue`, `ui.copyNamed`, `ui.changeNamed`, `ui.save`, `ui.cancel`, `ui.notSaved`, `ui.notSavedText`,
`ui.changedMeanwhile`.

## Agent

A `<dl>` with a `<dt>` and a `<dd>` per value. The buttons are named "Copy IBAN" and "Change Phone"; the field that
opens has the `key` as its `name`, and so has the button of a value with `options`.

## Gotchas

- With a mouse the buttons show on the row under the pointer and with the focus; on touch screens they always do.
  Their room is kept, so nothing moves. At rest a dotted line under the value says that it can be changed; what
  stands in a `value-<key>` slot and a link have none, there the pencil alone says it.
- A press on the text of a value that can be changed opens it as well. Marking a part of it does not.
- What was saved arrives through `items`. Until then, 3 s at most, the field keeps what was typed and turns. A `save` that
  changes nothing at all in `items` keeps it that long.
- `save` is called while its `record` is shown, never after. Who chooses twice within one answer and goes to the next
  record before it comes has saved the first choice only.
- What is typed for a `record` and was not saved is kept as long as the list is on the page; in a
  [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md), which makes the list anew for every record, as long as the drawer
  is. A page that does the same with a `:key` provides the place for it: `provide('ui-drafts', new Map())`.
- In a form it saves its value alone: Enter in the field does not send the form around it.
- A value with `options` that has none of them (a closed folder, a list still being read) stands there in the words of `value`.
- With a finger rows with something to press are 44px high where the names stand beside the values, 32px elsewhere.
- Three facts, `stacked` with three `columns`, stand side by side on a phone, too: keep their values short.
- Its first and last words stand on the edge of its box, as those of a paragraph do.
- Two columns are read along the row. Facts that belong together go into a list of their own under a heading.
- In a value that is a link the pencil is the only way to change it.
- With `href` an address too long for its line goes on after the @ or before a dot, not inside a word.
