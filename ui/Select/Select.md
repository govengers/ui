---
name: Select
tier: primitive
group: Input
line: Native dropdown for one value out of a short list
intent: [picker, enum field, select, dropdown, choose one, page size select]
uses: [Icon, Field]
livewire: false
status: ready
laws: [jakobs-law, occams-razor, postels-law]
---

# Select

The native `<select>` with a drawn chevron, no custom listbox. Options carry their own value type:
a number option emits a number. Put it inside a `Field` for label, hint and error.
More than about 15 options, or options from the server: `Combobox`.

## When to use it

- One of about 5 to 15 fixed values, or of fewer where there is no room to show them all.
- The browser draws the open list, so a phone shows its own picker.

## Use something else when

- Up to about five options that are worth comparing: [RadioGroup](../RadioGroup/RadioGroup.md).
- More than about 15 options, or records from the server: [Combobox](../Combobox/Combobox.md).
- Several values: [Checkbox](../Checkbox/Checkbox.md) over an array, or
  [FacetFilter](../blocks/FacetFilter/FacetFilter.md) above a list.
- Actions instead of a value: [Menu](../Menu/Menu.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Select.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Icon`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Select.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | `null` | `null` shows the placeholder |
| `options` | `{ value: string \| number; label: string; disabled?: boolean }[]` | required | labels are already translated |
| `placeholder` | `string` | none | a disabled empty first option, selected while `modelValue` is `null` |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `disabled` | `boolean` | `false` | |
| `size` | `sm \| md \| lg` | `md` | |

## Slots

None.

## Events

| Event | Payload |
|-------|---------|
| `update:modelValue` | `string \| number`: the chosen option's `value`, in its original type |

## Agent

The driver selects by option label or by value; both are the native `<select>`. `data-action`
and other attributes land on the `<select>`, only `class` and `style` on the wrapper.

## Gotchas

- Without a `placeholder`, a `null` model shows the browser's first option while the model stays
  `null`. Give a placeholder or an initial value.
- The placeholder cannot be chosen again once a value is set; clearing is the caller's job.
- With `required` from the Field, native validation treats the placeholder as empty.
- On touch screens the text is at least 16 px (`--ui-field-text-min`, D84), whatever the `size`
  or density: phone browsers zoom the page when a focused field's text is smaller.
