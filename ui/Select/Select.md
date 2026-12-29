---
name: Select
tier: primitive
group: Input
line: One value out of a short list: the native field, a drawn list for a mouse, a phone's own picker
intent: [picker, enum field, select, dropdown, choose one, page size select, status field]
uses: [Button, Field, Icon, Tooltip, fit, listbox]
livewire: false
status: ready
laws: [jakobs-law, occams-razor, postels-law]
---

# Select

The native `<select>`: forms, validation, the keys and an agent's driver work as they always did. With
a mouse its open list has the look of every other list here, with groups, icons, a hint and a second
line. On a phone it is the phone's own picker. It shows the value it was given, also when the options
do not hold it.

## When to use it

- One of about 5 to 15 fixed values, or of fewer where there is no room to show them all.
- In a form, a filter bar or a table head, where a field of one line is expected.

## Use something else when

- Up to about five options that are worth comparing: [RadioGroup](../RadioGroup/RadioGroup.md), or
  [SegmentedControl](../SegmentedControl/SegmentedControl.md) for a view that changes at once.
- More than about 15 options, or records from the server: [Combobox](../Combobox/Combobox.md).
- A value that is changed where it stands, in a table cell or a list of facts, or several values:
  [ValuePicker](../ValuePicker/ValuePicker.md).
- Several values in a form: [TokenField](../TokenField/TokenField.md), or
  [Checkbox](../Checkbox/Checkbox.md) over an array when all have room, or
  [FacetFilter](../blocks/FacetFilter/FacetFilter.md) above a list.
- Actions instead of a value: [Menu](../Menu/Menu.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Select.vue` | to use it: skim; to change it: read | the behaviour; its box and states are `field.css` of Field |
| the cards of `Icon`, `Field`, `Button` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Select.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | none | nothing, or `''` without such an option, shows the placeholder |
| `options` | `ListOption[]` | required | see below; labels are already translated |
| `placeholder` | `string` | `ui.notSet` | what the field says while nothing is chosen; no row of the list |
| `none` | `string` | none | a first row that takes the value away: "No carrier". It emits `null` |
| `selected` | `ListOption` | none | the option of `modelValue` when `options` no longer holds it, so that its label is shown |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `disabled` | `boolean` | `false` | |
| `readonly` | `boolean` | `false` | the value can be read, focused and sent, not changed |
| `size` | `sm \| md \| lg` | `md` | the height of the Button of the same size |
| `loading` | `boolean` | `false` | the options are on their way: a turning mark, after `--ui-loading-delay` |
| `failed` | `boolean` | `false` | the options did not come: the field says so and has a Retry |

`ListOption` is `{ value, label, hint?, note?, icon?, tone?, group?, disabled? }` of
[listbox](../listbox.md). `hint` stands at the end of the row, and of the closed field where the label leaves room for it, `note` under the label
in the open list only: what still matters once it is chosen belongs into the hint of the Field. Options with
the same `group` stand together under that name.

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number \| null` | another option was chosen: its `value` in its own type, `null` from the `none` row |
| `retry` | none | Retry was pressed after `failed` |

## Exposes

`focus()`.

## Keys

The browser's: letters jump to a row, the arrows move, Enter or Space takes, Escape closes and keeps
the value.

## Motion

The drawn list grows out of the field and is gone faster than it came. It is as wide as the field, under
a narrow one as its longest row up to 24rem. It opens below, above when there is no room below, and
scrolls when neither side has enough. The chevron turns.

## Agent

The driver selects by option label or by value; both are the native `<select>`. `data-action`
and other attributes land on the `<select>`, only `class` and `style` on the wrapper.

## Gotchas

- The model decides what is shown. A page that keeps its value after `update:modelValue` sees the field
  go back to it.
- A phone's picker, and a browser that cannot draw the list yet (Firefox), know one line per option: "Our own
  van, free, Tuesdays and Fridays, up to 40 km". Hint and note stand behind the label there; the closed field shows label
  and hint. Icons are not shown. Keep a note short, or take a [ValuePicker](../ValuePicker/ValuePicker.md).
- A form that is reset gives the field back the value of the page, not the first option: set the value in
  `@reset`.
- A value that is cut stands in a tooltip, by pointer and by focus.
- An option's `avatar` is not drawn: people are a Combobox.
- With `required` from the Field, nothing chosen counts as missing, and so does the `none` row. Not while it is
  `readonly`: nobody could put it right.
- No depot, no carrier yet: say so in `placeholder`, and in the hint of the Field where one is added.
- An `error` of the Field is what your page found: it does not hold up a form by itself, here as in every field.
  A value that must not be sent, like a carrier that has stopped, is refused where the page sends it.
- The type of the event is the type of `modelValue`. With `none`, bind something that can be `null`.
- On touch screens the text is at least 16 px (`--ui-field-text-min`, D84), whatever the `size`
  or density: phone browsers zoom the page when a focused field's text is smaller.
