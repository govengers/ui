---
name: LineItems
tier: block
group: Input
line: Lines of an invoice, order or quote, with totals
intent: [invoice lines, line items, order positions, quote lines, invoice editor, order entry, position table, line item grid, invoice totals, vat per rate, cart lines, bill of quantities]
uses: [Button, Combobox, Field, Icon, Menu, MoneyInput, NumberField, OptionList, Select, Skeleton, Toast, amount, changed, drag, focus, format, listbox, shortcuts, submit, undo]
livewire: false
status: ready
laws: [postels-law, jakobs-law, flow, doherty-threshold]
---

# LineItems

What somebody bills, orders or offers, line by line: words, quantity, unit, price, tax, amount. At rest it
reads like the printed paper; the line somebody is in shows its fields. The last row is always empty and
becomes a line with the first letter. Amounts, the tax per rate and the total follow every key, in whole
cents. Every step can be taken back, a cell that was typed over as well. Where there is no room for columns, in
a pane or on a phone, each line is a card with its amount always in sight. `readonly`, and on paper in any
case, the same lines are a plain table.

## When to use it

- Invoices, credit notes, orders, quotes, delivery notes with prices: everything that is a list of things
  with a quantity and a price, and a total under it.
- The same lines once they are issued or sent: `readonly`.
- The totals alone, on a server or in a list: `sumLines`.

```vue
<LineItems v-model="invoice.lines" :units="units" :taxes="taxes" :errors="errors" label="Lines of the invoice" />
<LineItems v-model="order.lines" :search="searchArticles" items-only label="Lines of the order" />
<LineItems v-model="quote.lines" :items="catalogue" :units="units" :taxes="taxes" discounts :extras="['text', 'discount']" />
<LineItems v-model="receipt.lines" gross :taxes="taxes" />
```

## Use something else when

- Records with a page of their own: [Table](../../Table/Table.md), its cells open with
  [ValuePicker](../../ValuePicker/ValuePicker.md).
- Fields of one record: [Field](../../Field/Field.md) and [LiveForm](../LiveForm/LiveForm.md).
- A journal entry, whose lines are debit or credit and come out at zero: a [Table](../../Table/Table.md) with a
  MoneyInput in its cells. These lines have one amount each.
- One amount: [MoneyInput](../../MoneyInput/MoneyInput.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `lines.ts` | always | the types of a line, a tax, an article; the arithmetic a server has to share |
| `LineItems.demo.vue` | to use it | an invoice, a quote with articles, an order, errors, a receipt |
| `LineItems.vue`, `LineItems.css` | to change it | the columns, the room, the drag |
| `useLineEdits.ts` | to change what a step does | writing, adding, deleting, moving, pasting |
| `useLineSteps.ts`, `trail.ts` | to change how a step is taken back | with a toast and the application's history, or by key alone |
| `useLineKeys.ts` | to change a key | the way through the lines by keyboard |
| `paste.ts`, `pasteLines.ts` | to read another kind of table | which pasted cell goes where; cells as lines, pure |
| `useLineErrors.ts`, `slide.ts`, `context.ts`, `words.ts` | to change one of these | errors by line, rows on their way, what the parts share, a line in words |
| `LineRow.vue`, `LineCard.vue`, `LineCell.vue`, `LineText.vue`, `LineOff.vue`, `LinesRead.vue`, `LineTotals.vue` | to change one of these parts | none of them is used alone |

Do not load:

| Skip | Why |
|------|-----|
| `*.test.ts` | tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `Line[]` | required | see below. It never changes the array it got |
| `of` | `string \| number` | none | what these are the lines of: the id of the invoice. Needed where another one can come into the same place |
| `currency` | `string` | `EUR` | ISO 4217; amounts are in its smallest unit. It stands at the total, not on every line |
| `taxes` | `Tax[]` | none | `{ value, label, rate, note? }`. Without it there is no column and one total |
| `taxLabel` | `string` | `VAT` | "Sales tax", "GST" |
| `gross` | `boolean` | `false` | prices hold the tax: the total first, what it includes under it |
| `units` | `ListOption[]` | none | without it there is no column |
| `discounts` | `boolean` | `false` | a column for a discount on a line, in percent |
| `digits` | `number` | those of the currency | more decimals for a price: with 4, a price of 125 is 0.0125 |
| `items` | `LineOption[]` | none | articles offered under the words while somebody writes: `{ value, label, hint?, text?, unit?, price?, tax? }`. The list shows the price behind the `hint`, on a phone the `hint` under the label |
| `search` | `(text, signal) => Promise<{ options, total? }>` | none | the same from the server. When it fails that is said under the field, with Retry; words can be written all the same |
| `itemsOnly` | `boolean` | `false` | only what is in the list can stand on a line: a Combobox in place of free words |
| `extras` | `('text' \| 'discount')[]` | none | buttons under the lines: words in between, a discount on everything above |
| `defaults` | `Partial<Line>` | none | what a first line starts with; the next goes on with unit and tax of the one before |
| `errors` | `Record<string, string>` | none | by the name of the field, `lines.0.price`: the `errors` of `useSubmit` or `useLiveForm` |
| `name` | `string` | `lines` | the start of the names of all fields. Two of these in one form need two names |
| `label` | `string` | `Lines` | what these are the lines of, for assistive technology and the list of shortcuts. In a DetailForm the bar calls them by it, "Changed: Lines of the invoice", when `name` is the key in the patch |
| `readonly` | `boolean` | `false` | a table without fields. On paper it is that in any case |
| `frameless` | `boolean` | `false` | no box of its own: in a Card, in a pane |
| `loading` | `boolean` | `false` | the head stands, three lines wait |

### A line

| Key | What |
|-----|------|
| `id` | a string. New lines get one that starts with `new-`: a server gives its own |
| `kind` | none for a line with a price; `text` for words only; `discount` for one off everything above it |
| `item` | the article it was made from; `null` again as soon as somebody writes other words |
| `text` | with line breaks, as it is printed |
| `quantity` | up to three decimals; below zero what is given back |
| `unit`, `tax` | the `value` of one of `units`, `taxes` |
| `price` | in cents for one; of a discount the fixed amount it takes off |
| `discount` | in percent, 0 to 100, up to three decimals |

### How it is worked out

`sumLines(lines, { taxes, gross, finer })` answers `{ amounts, above, net, taxes, tax, total, open, untaxed }`; a
server that does the same gets the same cents.

1. Quantity times price less discount, rounded once per line, half a cent up.
2. A discount is taken off the sum of the lines above it, and each tax rate bears its part to the last cent.
3. The tax is rounded once per rate, on the sum of its lines, never per line.
4. A line without a quantity or a price has no amount and counts nothing. Its id is in `open`: what is missing stands
   in the place of its amount, and under the total how many there are, on paper too. A line that was just begun is
   given the time to be written. The same for a discount of so much with nothing above it to take it off.
5. A line whose `tax` is none of `taxes` counts without tax. Its id is in `untaxed`, and both the line and the
   total say so.

## Slots

None: what else belongs to the paper stands around it.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `Line[]` | with every key, and once for each thing added, deleted, moved, pasted or undone |

## Keys

| Key | What |
|-----|------|
| Tab, Shift Tab | the next field, the one before, as everywhere; the grip and the bin are left out |
| Enter | the same field of the next line; from the last line to the empty one. As a card: the next field |
| Shift Enter | the line above; in the words a line break |
| Up, Down in a number | the line above, below. It counts nothing up. As a card: one more, one less, as plus and minus beside it |
| Up, Down in the words | the same, out of their first and last line |
| Alt Up, Alt Down | moves the line; on a button of the line too, like the next three |
| Alt Enter | a new line under this one |
| Ctrl/Cmd D | the line once more, under this one |
| Ctrl/Cmd Backspace | deletes the line, in the words only where nothing stands before the caret |
| Ctrl/Cmd Z | takes back the letters typed in this field, then step by step what was done before: a cell, a line that was added, moved, deleted or pasted. The focus goes where it happened |
| Ctrl/Cmd Shift Z, Ctrl Y | does it again |
| Escape | what stood in the field when somebody came |
| Down in the words, while articles are offered | goes into the list; Enter takes one. Without it Enter and Tab keep the words |
| Ctrl/Cmd Enter | not used here: it is the page's |

## Pasting

Cells copied in a spreadsheet go in from the field that has the focus, to the right and down, over lines that
are there and on into new ones. A head that names the columns decides what is what; without one a column
goes to the next field that can read it. Position numbers, a head and worked out amounts stay out; a first row that was
taken for a head without being one of these names, and a column nothing here can read, are named in the toast. Words over one
column of prices are no head but a price that is still to come: the row stays, or the next price would stand at the wrong article. Bare numbers are a
discount only under a head that says so, with a % or pasted into that field: anywhere else they are marked. A line
that was changed while `search` took its time is not gone over: the rows go in before it. An empty row
passes over the line in its place, an empty cell leaves what stands there. With
`items` or `search` a text that is an article becomes it. A cell that cannot be read, a price in another
currency too, stays empty, is marked with what stood there, and the first of them has the focus. All of it is one
step to undo, and what was put right by hand since stays.

## Motion

Rows go to their new places when somebody adds, deletes or moves one, up to fifty of them. The fields of a card
fade in under its words, which stay where they are. The total is tinted for a moment when a step changes it.
Nothing moves while somebody types.

## Agent

Every field has its name: `lines.2.price`. The empty row has none; `fill` of its field makes the line. The
place of a line in the array is the number in the name, words and discounts counted.

## Gotchas

- Check it with a form: `required`, wrong numbers and limits are the browser's validity, so `useSubmit`
  finds the first field, also in a closed card. Empty lines are no lines and stop nobody.
- `provideUndo()` in the root gives deleting, dragging and pasting a place in the history of the application, and
  needs a `<Toast />`. Without it the toast alone has the button. What is in sight anyway has no toast.
- Another invoice in the same place needs another `of`, or a `:key`: it ends all steps, so that nothing of one paper can
  come back on another, and a paste that waited for `search` lands on none. Lines of which none was there before do the
  same without it, but two invoices without a line look alike. The same once it is `readonly`.
- An error belongs to the line that stood in its place when it came, and stays with it when others go or move.
  Pass the `errors` of `useSubmit` or `useLiveForm` as they are; your own as a new object for each answer.
- What it shows is not proof: a server works the lines out again, with `lines.ts` or by the same rules.
- It takes about 24 ms per key with 200 lines. For thousands, send a file. A preview beside it that is drawn anew with every key costs more than the lines do: with 60 lines 17 ms alone, 49 with the paper of an invoice.
- Another width while somebody is in a field changes to cards, or back, once that field is left: what is typed there is not lost.
- A line whose rate is none of `taxes`, and a fixed discount with nothing above it, do not pass the form.
- Cards or columns is a question of its own width, not of the screen's. A column is as wide as its longest unit or
  rate, up to eleven letters.
