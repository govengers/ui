---
name: Field
tier: primitive
group: Input
line: Label, hint, error, warning and count around one control
intent: [form field, validation error, helper text, required, optional, label, hint, character count, form errors, error message, warning, success message, settings row]
uses: [Icon]
livewire: false
status: ready
laws: [chunking, law-of-proximity, millers-law, paradox-of-the-active-user, postels-law]
---

# Field

Label, hint and error around one control. The control inside gets its `id`, `aria-describedby`,
`aria-invalid` and `required` on its own (`field.ts`), so a form is a stack of Fields and nothing else.
What the browser checks (`required`, `type="email"`, `min`, a pattern) is said here too, in our words:
no form shows a browser's bubble.

## When to use it

- Around every control of a form; it connects label, hint and error with the control.
- With `group`, around what has a label of its own in every part: `RadioGroup`, `CheckboxGroup`,
  `SegmentedControl`, a `Slider` with two thumbs.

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
| `validity.ts` | to change what is said about a wrong value, or when | the one place for it |
| `field.css` | to write a control of your own: read | the box every control has in common |
| the card of `Icon` | when its props show up here | what the composed piece does |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Field.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | |
| `hint` | `string` | none | what to know before filling it in; it stays under an error, where it is needed most |
| `error` | `string` | none | what the server or the page refuses. The short phrases of servers ("must not be empty") become a sentence. Shown with an icon, never by colour alone; marks the control invalid |
| `warning` | `string` | none | worth knowing, but it stops nobody: "This number was used on 12 November.". An error goes first |
| `success` | `string` | none | checked, and right: "Confirmed by the register.". Only for what somebody waits for, not for every field that is filled in, and only as long as the field holds what was checked |
| `required` | `boolean` | `false` | a mark on the label, `required` on the control |
| `optional` | `boolean` | `false` | the word "optional" beside the label: for the few in a form where most are needed |
| `hideLabel` | `boolean` | `false` | label for assistive technology only (search boxes) |
| `group` | `boolean` | `false` | a `fieldset` with the label as `legend`; for `Checkbox` groups and `RadioGroup` (radios are always a `RadioGroup` in a `Field group`, D95); `ui-lint` asks for it (UL-023) |
| `row` | `boolean` | `false` | label and hint at the start, the control beside them: a list of settings. Under each other on a screen under 40rem, and in a container (`container-type: inline-size`, a DetailForm is one) under 25rem. `--ui-field-label: 5rem` on the form makes the first column that wide |

## Slots

| Slot | Content |
|------|---------|
| default | exactly one control; with `group`, Checkboxes or one `RadioGroup` |
| `aside` | at the end of the label's line: a link such as "Forgot password?". The Tab key reaches it after the control |

## A form

One way for all of them. The Field says what the browser finds when it is left; `errors` of `useSubmit` says it when the
form is sent, and what the server refused. Every Field gets its own, or pressing Send with it empty says nothing.

```vue
<form v-bind="form">
  <Field label="Email" :error="errors.email" required><Input v-model="email" type="email" name="email" /></Field>
  <Button type="submit" variant="primary" :loading="busy" data-action="createContact">Add contact</Button>
</form>
```

`form`, `errors` and `busy` come from [useSubmit](../submit.md); [LiveForm](../blocks/LiveForm/LiveForm.md) has
`errors` of its own. A plain `<form @submit.prevent="...">` works the same: a wrong field stops it.

| Moment | What the Field does |
|--------|---------------------|
| the form is sent | every wrong field says so, the first one gets the focus and is read out. The others are read out when somebody comes to them |
| a field is left | it says so when its value was changed and is wrong. One that was only passed through stays quiet |
| while typing | none ever comes. One that stands there keeps up: "12 characters too many" counts down, and it goes as soon as the value is right, typed or chosen from a list |
| another field makes it wrong | a control that knows its own rule says so at once with `useField()?.judge(control)`, as a due date before the invoice date |
| a press on something else | a line comes or goes only after the click has landed, also that of a finger, which is up before the field loses the focus: nothing moves away from under it. A piece of your own that folds or grows when it is left waits with `afterPress` of `validity.ts`, and looks then whether the focus is back in it: the click may have opened it anew |

`error` only says something. It does not hold the form back: whether a refused value is right by now, only
the server knows. A rule of the page that must hold it back belongs to the control as well:

```ts
const vat = useTemplateRef('vat') // <Field :error="vatError"><Input ref="vat" ... /></Field>
useRefusal(() => vat.value?.input, () => vatError.value) // ui/Field/field.ts; undefined: nothing is wrong
```

A third argument tells when the reason is about something half typed, as in Combobox: `() => true` keeps the Field from
saying it with every letter; who leaves the control or sends the form hears it. A control in a dialog that is on its way out says nothing.

Then sending stops, the Field says why and the control has the focus. Not with `setCustomValidity`: the
browser keeps one sentence, and the `limit` of an Input or a Textarea would take it back. In a `group` only the control that is
wrong is marked; an `error` from the page is about all of them.

## Motion

The line under the control (error, warning, success, note) comes out of it: it fades in and travels 4 px.
It goes at once.

## Your own control

`useControl()` in a component with `inheritAttrs: false`: `v-bind="box"` on the element with the border,
which has the class `ui-control`, and `v-bind="native"` on the native element, which has
`ui-control__native`. Height, hover, focus, wrong, read only, disabled and filled in by the browser then
look like everywhere else (`field.css`).

## Gotchas

- One control per Field, unless `group`: then the Field is a fieldset and each Checkbox inside
  carries its own label.
- Three spaces in an Input or a Textarea are nothing: `required` refuses them. In a password they count.
- The count is the one of the database and the server (`varchar(n)`, runes): an emoji is one, one with a skin
  colour is two.
- Write the control yourself without a Field when it has a visible label elsewhere (a table
  filter row); then pass `aria-label` on the control. Nobody then says what is wrong with it.
- Ask a control silently with `control.validity.valid`. `checkValidity()` counts as sending the form:
  the Field speaks and takes the focus.
- What it finds wrong, and an `error` for the control with the focus, is scrolled into sight when the edge of the screen or the foot of a
  [Table](../Table/Table.md) hides it; what has the focus by then stays in sight, too. Not once the control itself was scrolled away.
- No space is kept for the sentence: what stands below moves down by a line, after the press that left
  the field has landed. Forty empty lines in a form of forty fields would cost more.
- Fields about somebody else (a supplier's contact) have no `autocomplete`: the browser would offer the
  name of the person who types.
- `<Button type="reset">` alone changes nothing: a control shows what the page holds, so the page sets that back,
  `<form @reset="Object.assign(contact, blank())">`. Half a word that never became a value goes with it.
- Most fields of a form are needed: mark the few that are not with `optional`, and leave `required`
  on the others; the star stands for it.
