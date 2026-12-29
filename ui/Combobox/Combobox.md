---
name: Combobox
tier: primitive
group: Input
line: One value out of a long list, found by typing, also on the server or made on the spot
intent: [autocomplete, typeahead, searchable select, customer picker, combobox, choose a record, project picker, user picker, long list, search on the server, create an option, person picker]
uses: [Field, Icon, listbox, OptionList]
livewire: false
status: ready
laws: [hicks-law, jakobs-law, postels-law, doherty-threshold]
---

# Combobox

One value out of many, found by typing: the list is given (`options`) or asked from the server
(`search`). Rows can have a group, a person's picture or an icon, a hint and a second line. It holds
one listed value, by its `value`, a number or a text that is not empty; with `create` what is typed and not there is offered as a new one. The list opens on
a click, on typing and on the up and down arrows, never on focus. On a phone a long list is a sheet
from the bottom with its own search field.

## When to use it

- More than about 15 options, or records from the server: a customer, a project, a person.
- The value must be one that is listed, or one that can be made here from its name alone.

```vue
<Field :label="t('orders.customer')" :error="errors.customerId">
  <Combobox v-model="fields.customerId" name="customerId" :search="searchCustomers" :selected="customer" />
</Field>
```

The page has a `live.customers` for this; a new project begins with `live.users`. `OptionSearch` is a type of `@/ui/OptionList/options`,
`connection` is `useLiveConnection()` from `@/api/vue`. An option is `{ value, label, hint?, detail?, note?, icon?, tone?, avatar?, group?, disabled? }`: `hint` at the end of the row and
searched too, `detail` behind it, a price, `note` a second line, `avatar` a picture's address or `true` for initials ([listbox](../listbox.md)). Where the person may choose again, take `selected` from `@select`.

```ts
const customer = computed(() => order.value && { value: order.value.customer.id, label: order.value.customer.name })
const searchCustomers: OptionSearch = async (text, signal) => {
  const page = await connection.value.query(live.customers, { ...(text ? { filter: { search: text } } : {}), limit: 20 }, { signal })
  return { options: page.items.map((item) => ({ value: item.id, label: item.name, hint: item.city })), total: page.total }
}
```

## Use something else when

- Fewer fixed options: [Select](../Select/Select.md), or up to about five
  [RadioGroup](../RadioGroup/RadioGroup.md).
- Free text with suggestions: [Input](../Input/Input.md) with a `<datalist>`.
- Several values: [TokenField](../TokenField/TokenField.md).
- A value that is changed where it stands, in a table cell or a list of facts:
  [ValuePicker](../ValuePicker/ValuePicker.md).
- Several values as a list filter: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).
- Unsure which control fits: [Building a form](../../patterns/building-a-form.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Combobox.vue` | to use it: skim; to change it: read | the field and what leaving it means |
| the card of `listbox` | always | `ListOption`, what a row can hold |
| the card of `OptionList` | to change the open list | the rows, the search and the panel |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Combobox.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | `null` | the chosen option's `value` |
| `options` | `ListOption[]` | none | the whole list; every typed word must occur in label or hint, accents and case aside |
| `search` | `(text, signal) => Promise<{ options, total? }>` | none | asks the server; wins over `options`; `''` asks for the first records |
| `selected` | `ListOption \| null` | none | the option of a `modelValue` that `options` does not hold; without it the field shows the bare value |
| `create` | `(text) => ListOption`, or a promise | none | a last row "Add “Stool”" makes what is typed and not there; what it answers is chosen, what it throws is said under the row |
| `placeholder` | `string` | none | |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `disabled` | `boolean` | `false` | |
| `size` | `sm \| md \| lg \| xl` | `md` | `xl` is 64 px high, beside a [NumberField](../NumberField/NumberField.md) of that size, for gloves |

`OptionSearch` and `OptionCreate` are types of `OptionList/options.ts`. Other attributes (`aria-label`, `required`, `data-*`) land on the
`<input>`, `class` and `style` on the wrapper. With `readonly`, and in a disabled `<fieldset>`, the
list does not open.

## Slots

| Slot | Content |
|------|---------|
| `option` | instead of the words of a row; scope `option`, `active`, `chosen` |
| `footer` | under the rows, what is no row: a link to where they are kept. Tab goes into it while nothing is typed, Escape comes back |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number \| null` | another option was chosen, in its original type; `null` when the field was cleared |
| `select` | `ListOption` | another option was chosen, after `update:modelValue` |

## Exposes

`focus()`.

## Keys and leaving

| Key | List closed | List open |
|-----|-------------|-----------|
| up, down | opens it | move, wrap, skip disabled options; nothing while it loads |
| Enter | submits the form | chooses the active option; before the answer, the first one when it is there; searches again after a failure |
| Tab | moves on | after typing, chooses the active option, or the first one when the answer is there; moves on. With `create` and nothing that matches that is "Add" |
| Escape | takes back what was typed and left; else not handled, a dialog closes | closes the list and restores the label |
| Page up, Page down | the page's | go on by six rows |
| Home, End, left, right | the caret | the caret |

Typing makes the first match active; a label that is exactly the text comes before those that go on. Opening with a click focuses the field and selects the label, so typing replaces it
and does not add to it; the next click sets the caret.

What a key does never depends on how fast the server is. Enter and Tab before the answer hold for the
answer: the text stays, the chevron turns, the value comes with it. Another letter or Escape calls it off, and so does another value from the page.
A whole name means that option and nobody else. Where it does not say who, no row is active, the arrow says
it, and a text that is left stays, and the field says so: two have the name, or the one who has it cannot be chosen.

Leaving the field (a click elsewhere, Tab) closes the list: an emptied field emits `null`, a text that
is exactly one label chooses it. Any other text stays, and the field says that nothing is chosen for
it, or why the server did not answer. A form with it is not sent, nor is one that a key sends in the middle of
a word, and the value is what it was. Escape, discarding the form or
the X takes the text back.

On a phone, where a list of more than 7 options or a search is a sheet, the focus is in the sheet: the
same keys work in its search field, and closing it gives the focus back.

## Motion

The panel grows out of the field, above it when there is no room below, and is gone faster than it
came. The rows change at once. The sheet slides up.

## Agent

One step: `fill` writes the text, waits for the list, also from a server, chooses the option of that name and leaves the field; a `value` only where the search finds the record by it, for it is typed
like a name. An option it cannot
find stops the plan and says so.

```ts
{ kind: 'fill', target: { field: 'customerId' }, value: 'Nordlicht Maschinenservice' },
```

## Gotchas

- The type of `update:modelValue` follows `modelValue`. The component is generic, so a template ref to
  it is `useTemplateRef<{ focus: () => void }>('field')`, not `InstanceType<typeof Combobox>`.
- A field that stays on the page while the record changes: give it `:key="record.id"`. A new value calls off
  what the field still waits for, but two records can have the same one.
- Give options of the same name a `hint` that tells them apart, a town or a number. The hint of the chosen one
  stands muted at the end of the closed field where the name leaves room for all of it, and is read with the field.
- A search answers the options with exactly the typed name first: then a second one beyond the answer is
  known by a `total` with nothing but that name before it.
- With `search`, always pass `selected`, and update it with the value: the piece knows the label
  of what was chosen in it, not of a value that came from a record or a push.
- The input holds the label, so a native form post would send the label under `name`; read
  `v-model`.
- The first 50 rows are shown, with "The first 50 of 120" under them. A search answers about 20
  and the `total`; the piece does not page.
- A search starts 150 ms after the last key, at once on opening. A newer text aborts the older
  signal and only the newest answer counts, also when the search ignores the signal. The old rows
  stay until then: no key takes one, a press does, because it means the row that was seen.
- `required` takes the X from a chosen value and lets the browser refuse the submit. An emptied field still emits `null`: the model has to take it.
- X and Retry are not tab stops: emptying the field and Enter do the same from the keyboard.
- What the field says about a text stands in the [Field](../Field/Field.md) around it. Without one there is
  only the red line, so give a Combobox in a filter bar a Field with `hide-label`.
- `create` makes what somebody typed and left with Tab: leave it out where a new record must not come by the way.
- A `create` that asks the server may be left, too: the value comes with the answer. Escape calls it off;
  the new option is there then, and not chosen.
- The list is a manual popover inside the piece, so it lies over a `Dialog` it stands in and is
  not cut by a scrolling parent. The panel is as wide as the field; under one narrower
  than 16rem as wide as its longest row, up to 24rem.
- `options` that arrive while the list is open show up, but none is active until an arrow or the
  next key: render the field once the page has its options.
- On touch screens the text is at least 16 px (`--ui-field-text-min`, D84), whatever the `size`.
- Panel and sheet take the room above an on-screen keyboard (`visualViewport`). That is derived from
  the specification and tested with a stub, not measured on an iPhone or an Android phone.
