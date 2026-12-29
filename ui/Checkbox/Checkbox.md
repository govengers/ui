---
name: Checkbox
tier: primitive
group: Input
line: A box to tick, with its label and an optional line under it; one yes or no, or any number of a few
intent: [tick box, multi select, opt in, select all, checkbox, accept terms, checkbox group, indeterminate, mixed state]
uses: [Icon, Field]
livewire: false
status: ready
laws: [fittss-law, law-of-proximity, mental-model]
---

# Checkbox

The native checkbox, drawn with CSS, with its own label and an optional muted description. Binds a
boolean, or toggles `value` in an array like Vue's `v-model` on native checkboxes. It is a square in
every look, because a circle means "one of these". Box and words are the click target, a control's height
(`--ui-control-h`), 44 px on coarse pointers (D49); with `width: 100%` in its `class` it is the whole row.

## When to use it

- A yes or no that is saved together with the form.
- Any number of a few options: `CheckboxGroup` in a `Field` with `group`, with `all` for a box that ticks
  or clears them together.
- Something that has to be accepted before going on: one box with `required` and `error`.

```vue
<Field label="Print with it" group>
  <CheckboxGroup v-model="papers" name="papers" all="All papers" :options="[{ value: 'note', label: 'Delivery note' }, { value: 'labels', label: 'Pallet labels' }]" />
</Field>
<Checkbox v-model="terms" name="terms" required :error="errors['terms']" label="I accept the delivery terms" />
```

## Use something else when

- A setting that applies at once: [Switch](../Switch/Switch.md).
- Several out of more than have room, or new ones: [TokenField](../TokenField/TokenField.md).
- A state nobody changes here: a line in a [DescriptionList](../DescriptionList/DescriptionList.md).
- Exactly one of several options: [RadioGroup](../RadioGroup/RadioGroup.md) or
  [Select](../Select/Select.md).
- Narrowing a list by values: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).
- Selecting rows: [Table](../Table/Table.md) with `selectable`.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Checkbox.vue`, `CheckboxGroup.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Icon`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Checkbox.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean \| (string \| number)[]` | `false` | an array model toggles `value` in it |
| `value` | `string \| number` | none | required with an array model; posted with the form |
| `label` | `string` | none | the default slot overrides it |
| `description` | `string` | none | second line, muted, wired as `aria-describedby`; also the reason why a box cannot be ticked |
| `indeterminate` | `boolean` | `false` | some of what it stands for: a dash instead of the tick |
| `required` | `boolean` | `false` | this one box has to be ticked; `useSubmit` says so in `errors[name]` |
| `error` | `string` | none | what is wrong with this one box, a sentence under it (`role="alert"`); the box is red, ticked or not |
| `size` | `sm \| md` | `md` | `sm`: a 16 px box in a lower row, for tables and lists of filters |
| `disabled` | `boolean` | `false` | the box fades, label and description stay readable |
| `hideLabel` | `boolean` | `false` | label and description are for assistive technology only (a box in a table row), so nothing to press in it; an `error` stays visible |
| `name` | `string` | none | the agent's handle for the field (D23), and how `useSubmit` finds it: without one `required` is not asked and no `error` comes |

`CheckboxGroup.vue`: `modelValue`, the ticked values, with `update:modelValue` in the order of the options;
`options`, `{ value, label, description?, disabled? }[]`; `all`, the words of a box above the others, which stand under
its words then and which it says of: all, some, none. Pressed while some or none are ticked it ticks the rest, else it clears them;
what is disabled keeps its state and does not count. A value without an option (it is not offered any more) stays in the array: count and send what is offered, not the length of the array. With an empty `options` there is nothing, also no box for all: the page says why. `size` and `disabled` go to every box, `name` to those of the options. Boxes with content of their own stay
Checkboxes over one array.

## Slots

| Slot | Content |
|------|---------|
| default | the label, when it needs markup (a link to the terms). For a finger the link is as high as a target, so a tap beside its words does not tick |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `boolean`, or the new array for an array model | it was pressed |

## Motion

The tick is drawn from its short end in `--ui-duration-move` while the ground turns; the dash grows from its middle. A box that
is cleared loses its mark in one frame. Only for the person who ticks: what a push or a "select all" changes, ground, tick
and dash, and what is ticked from the start, is there at once. Under reduced motion the mark fades in.

## Agent

The accessible name is the label alone (`aria-labelledby`); the description is the description.
The driver checks it by that name. `data-action` lands on the row's `<label>`.

## Gotchas

- Several boxes, also a `CheckboxGroup`, belong in a `Field` with `group`: without it the Field's label names nothing.
- Inside a `Field` the checkbox takes the Field's hint and error (`aria-describedby`,
  `aria-invalid`), never its id: it has its own label.
- `required` of the Field is not applied: on a group it would require every box. For one box use its own `required`.
- "At least one" is checked where the form is sent, for an `error` alone stops nobody: in `useSubmit`,
  `if (!papers.value.some(isOffered)) throw { fields: { papers: 'The driver needs at least one paper.' } }`, and `:error="errors['papers']"`
  on the Field; a value that is not offered any more is no answer. The focus goes to the first box, and the sentence leaves
  with the next tick, also one of the box for all.
- The box follows `modelValue`, not the click: a parent that does not take the value gets the old
  state back, tick or dash, after its turn. Say why in `error`.
- A click on a mixed box asks for "on", also when the model below it is already `true`; the caller sets `indeterminate` from the model, as `CheckboxGroup` does.
- Not `disabled` while the form is sent, like every field ([building a form](../../patterns/building-a-form.md)): `send` takes what is
  ticked before its first `await`, and a tick that comes later counts for the next time.
- No cards: several framed boxes that may all be on are a wall of colour. A choice of one that is compared is a
  [RadioGroup](../RadioGroup/RadioGroup.md) in cards.
- Without `label` or slot there is no accessible name.
