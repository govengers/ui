---
name: Field
tier: primitive
group: Input
line: Label, hint and error around one form control
intent: [form field, validation error, helper text, required, label, hint]
uses: [Icon]
livewire: false
status: ready
laws: [chunking, law-of-proximity, millers-law, paradox-of-the-active-user, postels-law]
---

# Field

Label, hint and error around one control. The control inside gets its `id`, `aria-describedby`,
`aria-invalid` and `required` through `useField()` from `field.ts`, so a form is a stack of Fields
and nothing else.

## When to use it

- Around every control of a form; it connects label, hint and error with the control.
- With `group`, around one `RadioGroup` or several Checkboxes.

## Use something else when

- One Checkbox or Switch alone: [Checkbox](../Checkbox/Checkbox.md) and
  [Switch](../Switch/Switch.md) have their own label.
- The whole edit form of a record: [DetailForm](../blocks/DetailForm/DetailForm.md).
- A failure no single field explains: [Banner](../Banner/Banner.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Field.vue`, `field.ts` | to use it: skim; to change it: read | the behaviour |
| the card of `Icon` | when its props show up here | what the composed piece does |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Field.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | |
| `hint` | `string` | none | shown under the control when there is no error |
| `error` | `string` | none | shown instead of the hint, `role="alert"`, after an `alert-circle` icon so the error is not told by colour alone (WCAG 2.2 SC 1.4.1); marks the control invalid |
| `required` | `boolean` | `false` | asterisk on the label, `required` on the control |
| `hideLabel` | `boolean` | `false` | label for assistive technology only (search boxes) |
| `group` | `boolean` | `false` | a `fieldset` with the label as `legend`; for `Checkbox` groups and `RadioGroup` (radios are always a `RadioGroup` in a `Field group`, D95) |

## Slots

| Slot | Content |
|------|---------|
| default | exactly one control: `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`; with `group`, Checkboxes or one `RadioGroup` |

## With livewire

Map `ApiError.fields[name]` to `error`: `:error="errors.email"`. `useLiveForm` (block tier)
produces that map.

## Gotchas

- One control per Field, unless `group`: then the Field is a fieldset and each Checkbox inside
  carries its own label.
- Write the control yourself without a Field when it has a visible label elsewhere (a table
  filter row); then pass `aria-label` on the control.
- Native constraints (`required`, `type="email"`, `min`, `pattern`) paint the control's border
  red through `:user-invalid`: only after the user changed and left the field or tried to submit,
  never on a fresh form. The browser shows its own message on submit. Server errors still come
  through `error`, which also writes the sentence and sets `aria-invalid` (D95).
