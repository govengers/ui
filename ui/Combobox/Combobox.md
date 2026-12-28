---
name: Combobox
tier: primitive
group: Input
line: One value out of a long list, found by typing, also on the server
intent: [autocomplete, typeahead, searchable select, customer picker, combobox, choose a record, project picker, user picker, long list, search on the server]
uses: [Button, Field, Icon, Popover, listbox]
livewire: false
status: ready
laws: [hicks-law, jakobs-law, postels-law, doherty-threshold]
---

# Combobox

One value out of many, found by typing: the list is given (`options`) or asked from the server
(`search`). It holds listed values only, one at a time: no free text, no multiple choice, no
"create". The list opens on a click, on typing and on the up and down arrows, never on focus.

## When to use it

- More than about 15 options, or records from the server: a customer, a project, a person.
- The value must be one that is listed; the field takes one value and no free text.

```vue
<Field :label="t('orders.customer')" :error="errors.customerId">
  <Combobox v-model="fields.customerId" name="customerId" :search="searchCustomers" :selected="customer" />
</Field>
```

```ts
const customer = computed(() => order.value && { value: order.value.customer.id, label: order.value.customer.name })
const searchCustomers: ComboboxSearch = async (text, signal) => {
  const page = await connection.value.query(live.customers, { ...(text ? { filter: { search: text } } : {}), limit: 20 }, { signal })
  return { options: page.items.map((item) => ({ value: item.id, label: item.name, hint: item.city })), total: page.total }
}
```

## Use something else when

- Fewer fixed options: [Select](../Select/Select.md), or up to about five
  [RadioGroup](../RadioGroup/RadioGroup.md).
- Free text with suggestions: [Input](../Input/Input.md) with a `<datalist>`.
- Several values as a list filter: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).
- Unsure which control fits: [Building a form](../../patterns/building-a-form.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Combobox.vue`, `combobox.ts` | to use it: skim; to change it: read | the field and its panel; the rows and the search |
| the cards of `Field`, `listbox` | when their props show up here | the label, hint and error; the keys and the match |
| `ui/Popover/place.ts` | only when changing where the panel goes | copy it too, the panel is placed by it |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Combobox.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | `null` | the chosen option's `value` |
| `options` | `ComboboxOption[]` | none | the whole list: `{ value, label, hint?, disabled? }`; every typed word must occur in label or hint, accents and case aside |
| `search` | `(text, signal) => Promise<{ options, total? }>` | none | asks the server; wins over `options`; `''` asks for the first records |
| `selected` | `ComboboxOption \| null` | none | the option of a `modelValue` that `options` does not hold; without it the field shows the bare value |
| `placeholder` | `string` | none | |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `disabled` | `boolean` | `false` | |
| `size` | `sm \| md \| lg` | `md` | |

The types are in `combobox.ts`. Other attributes (`aria-label`, `required`, `data-*`) land on the
`<input>`, `class` and `style` on the wrapper. With `readonly`, and in a disabled `<fieldset>`, the
list does not open.

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number \| null` | another option was chosen, in its original type; `null` when the field was cleared |
| `select` | `ComboboxOption` | another option was chosen, after `update:modelValue` |

## Exposes

`focus()`.

## Keys and leaving

| Key | List closed | List open |
|-----|-------------|-----------|
| up, down | opens it | move, wrap, skip disabled options; nothing while it loads |
| Enter | submits the form | chooses the active option; nothing while it loads; searches again after a failure |
| Tab | moves on | after typing, chooses the active option; moves on |
| Escape | not handled, a dialog closes | closes the list and restores the label |
| Home, End, left, right | the caret | the caret |

Typing makes the first match active. Opening with a click focuses the field and selects the label, so typing replaces it
and does not add to it; the next click sets the caret. Leaving the field (a click elsewhere, Tab) closes the list:
an emptied field emits `null`, a text that equals exactly one label chooses it, any other text,
or one the search has not answered yet, goes back to the label of the value.

## Agent

A plan fills the field, then clicks the option by its value; the driver waits up to two seconds
for a target, so an answer from the server may take that long:

```ts
{ kind: 'fill', target: { field: 'customerId' }, value: 'Anna' },
{ kind: 'click', target: { selector: '[role=option][data-value="11"]' } },
```

## Gotchas

- With `search`, always pass `selected`, and update it with the value: the piece knows the label
  of what was chosen in it, not of a value that came from a record or a push.
- The input holds the label, so a native form post would send the label under `name`; read
  `v-model`.
- The first 50 rows are shown, with "The first 50 of 120" under them. A search answers about 20
  and the `total`; the piece does not page. With a `total` above the rows, leaving the field
  chooses nothing by its text: another record could carry the same label.
- A search starts 150 ms after the last key, at once on opening. A newer text aborts the older
  signal and only the newest answer counts, also when the search ignores the signal. The old rows
  stay until then, none active.
- The value cannot be cleared while the field is `required`: no X. An emptied required field still
  emits `null`, and the browser refuses the submit.
- X and Retry are not tab stops: emptying the field and Enter do the same from the keyboard.
- The list is a manual popover inside the piece, so it lies over a `Dialog` it stands in and is
  not cut by a scrolling parent. The panel is as wide as the field, at least 14rem.
- `options` that arrive while the list is open show up, but none is active until an arrow or the
  next key: render the field once the page has its options.
- On touch screens the text is at least 16 px (`--ui-field-text-min`, D84), whatever the `size`.
- The panel takes the room above an on-screen keyboard (`visualViewport`, `ui/Popover/Popover.md`).
  That is derived from the specification and tested with a stub, not measured on an iPhone or an
  Android phone.
