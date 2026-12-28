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
every look, because a circle means "one of these". The whole row is the click target, a control's height
(`--ui-control-h`), 44 px on coarse pointers (D49).

## When to use it

- A yes or no that is saved together with the form.
- Any number of a few options: Checkboxes over one array in a `Field` with `group`.
- Something that has to be accepted before going on: one box with `required` and `error`.

```vue
<Field label="Print with it" group>
  <div>
    <Checkbox label="All papers" :model-value="all" :indeterminate="some && !all" @update:model-value="chosen = all ? [] : papers.map(paper => paper.id)" />
    <Checkbox v-for="paper in papers" :key="paper.id" v-model="chosen" name="papers" :value="paper.id" :label="paper.name" />
  </div>
</Field>
```

## Use something else when

- A setting that applies at once: [Switch](../Switch/Switch.md).
- Several out of more than have room, or new ones: [TokenField](../TokenField/TokenField.md).
- Exactly one of several options: [RadioGroup](../RadioGroup/RadioGroup.md) or
  [Select](../Select/Select.md).
- Narrowing a list by values: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).
- Selecting rows: [Table](../Table/Table.md) with `selectable`.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Checkbox.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Icon`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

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
| `error` | `string` | none | what is wrong with this one box, a sentence under it (`role="alert"`) |
| `size` | `sm \| md` | `md` | `sm`: a 16 px box in a lower row, for tables and lists of filters |
| `disabled` | `boolean` | `false` | the box fades, label and description stay readable |
| `hideLabel` | `boolean` | `false` | the label is for assistive technology only (a box in a table row) |
| `name` | `string` | none | the agent's handle for the field (D23) |

## Slots

| Slot | Content |
|------|---------|
| default | the label, when it needs markup (a link to the terms) |

## Events

| Event | Payload |
|-------|---------|
| `update:modelValue` | `boolean`, or the new array for an array model |

## Motion

The tick is drawn from its short end in `--ui-duration` while the ground turns; the dash grows from its middle. A box that
is cleared loses its mark in one frame. Only for the person who ticks: what a push or a "select all" changes, and
what is ticked from the start, is there at once. Under reduced motion the mark fades in.

## Agent

The accessible name is the label alone (`aria-labelledby`); the description is the description.
The driver checks it by that name. `data-action` lands on the row's `<label>`.

## Gotchas

- Several boxes belong in a `Field` with `group`: without it the Field's label names nothing.
- Inside a `Field` the checkbox takes the Field's hint and error (`aria-describedby`,
  `aria-invalid`), never its id: it has its own label.
- `required` of the Field is not applied: on a group it would require every box. "At least one" is the
  Field's `error`; for one box use its own `required`.
- The box follows `modelValue`, not the click: a parent that does not take the value gets the old
  state back, tick or dash, after its turn. Say why in `error`.
- A click on a mixed box asks for "on"; the caller sets `indeterminate` from the model
  (select all is `some && !all`).
- Without `label` or slot there is no accessible name.
