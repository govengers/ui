---
name: Input
tier: primitive
group: Input
line: One line of text, an email, a password or a search, as high as the Button beside it
intent: [text field, search box, email, text input, password, phone number, url, clear button, character limit, caps lock]
uses: [Icon, Field]
livewire: false
status: ready
laws: [jakobs-law, postels-law]
---

# Input

The one text-like input over the native types. A password can be looked at, a search has its icon and
a button that clears it. Put it inside a `Field` for label, hint, error and count.

## When to use it

- One line of free text, an address, a password, a search.
- Codes and postal codes are `type="text"` with `inputmode="numeric"`: leading zeros stay.

## Use something else when

- A quantity, hours, a percentage: [NumberField](../NumberField/NumberField.md). An amount of money:
  [MoneyInput](../MoneyInput/MoneyInput.md). Input has no `type="number"`: the wheel changes such a
  field unseen, and it cannot show 1.234,50.
- More than one line: [Textarea](../Textarea/Textarea.md), or
  [Markdown](../blocks/Markdown/Markdown.md) with formatting.
- One of a fixed set: [RadioGroup](../RadioGroup/RadioGroup.md), [Select](../Select/Select.md), or
  [Combobox](../Combobox/Combobox.md) for a long list.
- A date or a time of the day: [DateField](../DateField/DateField.md), [TimeField](../TimeField/TimeField.md).
- A period with a start and an end: [RangePicker](../blocks/RangePicker/RangePicker.md).
- A file: [FileUpload](../blocks/FileUpload/FileUpload.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Input.vue` | to use it: skim; to change it: read | the behaviour; its box and states are `field.css` of Field |
| the cards of `Icon`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Input.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| null` | `''` | a date is `2026-11-02`, as `<input type="date">` has it |
| `type` | `text \| email \| password \| search \| url \| tel \| date \| time \| datetime-local` | `text` | native types only. The last three open the browser's own picker, which looks like no look: a [DateField](../DateField/DateField.md) or [TimeField](../TimeField/TimeField.md) is the way for a form |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `size` | `sm \| md \| lg` | `md` | the height of the Button of the same size |
| `align` | `start \| end` | `start` | `end` for figures that stand under each other |
| `limit` | `number` | none | most characters. The Field counts, nothing is cut off, and a longer text is refused with how much is too much |
| `clearable` | `boolean` | `false` | an X that empties it while there is text; a search has one anyway |
| `loading` | `boolean` | `false` | what was typed is being looked up or checked: a turning mark at the end, after `--ui-loading-delay` |
| `placeholder`, `disabled`, `readonly`, `autocomplete`, `min`, `max`, `step` | native | | passed through |
| `inputmode`, `enterkeyhint`, `pattern`, `minlength`, `maxlength`, `autocapitalize`, `spellcheck` | native attributes | | not props: they land on the `<input>` like every attribute (D49) |

A one-time code, a new password, a search:

```vue
<Input v-model="code" name="code" inputmode="numeric" autocomplete="one-time-code" />
<Input v-model="password" type="password" name="password" autocomplete="new-password" minlength="12" />
<Input v-model="search" type="search" name="suppliers" aria-label="Search suppliers" :loading="searching" />
```

## Slots

| Slot | Content |
|------|---------|
| `prefix` | what stands before the text and is always the same: an `Icon`, `portal.example/` before the name of a page. A search has its icon without it. Not `https://`: people paste whole addresses, `type="url"` takes them |
| `suffix` | a unit after the text. It is read out with the field |

A press on either puts the cursor into the field.

## Events

| Event | Payload |
|-------|---------|
| `update:modelValue` | `string`, on every input |

## Exposes

`focus()`, `select()`, and `input`, the native element, for a rule of the page: `useRefusal` ([Field](../Field/Field.md)).

## States

Hover darkens the line, focus puts a ring on it. Wrong: a red line, and the sentence in the Field.
Read only: a faint line and no ground, the value in full ink. Disabled: a filled box, the value muted
but readable. Filled in by the browser: a tint of the accent instead of the browser's blue.

## Motion

The X and the loading mark fade in and out. Everything else is there at once: it happens while typing.

## Gotchas

- Attributes you pass (`aria-label`, `data-action`, `autofocus`, `id`) land on the `<input>`; `class`
  and `style` on the box. In a Field the id is the Field's.
- `maxlength` cuts silently: only for codes of a fixed length. For anything somebody writes, `limit`.
- The X deletes like a person does: Ctrl or Cmd Z brings the text back.
- The X is not a stop for the Tab key: Escape clears a search in Chrome and Safari, and everybody can
  select and delete.
- While Caps Lock is on, a password in a Field says so.
- A password that is shown is hidden again when the form is sent, so the browser offers to remember it.
- On touch screens the text is at least 16 px (`--ui-field-text-min`, D84), whatever the `size`
  or density: phone browsers zoom the page when a focused field's text is smaller.
