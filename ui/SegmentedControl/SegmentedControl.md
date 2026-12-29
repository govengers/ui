---
name: SegmentedControl
tier: primitive
group: Actions
line: Two to five short choices side by side, one of them on, with a marker that slides
intent: [segmented control, button group, toggle group, view switcher, list or board, period switch, segmented buttons, toggle buttons]
uses: [Field, Icon, Tooltip]
livewire: false
status: ready
laws: [hicks-law, fittss-law, law-of-common-region]
---

# SegmentedControl

Short choices beside each other in one frame, exactly one of them on. Native radios underneath, so the arrow
keys move the choice and a form can post it. As high as a `Button` and an `Input` beside it.

## When to use it

- The view of the same things: a list, tiles, a timeline.
- A period or a unit over a figure: week, month, year; net, gross.
- In a form, a short choice of a few words: `block` in a `Field` with `group`, which has the `required` and the `error`.

```vue
<SegmentedControl v-model="view" :label="t('orders.view')" name="view"
  :options="[{ value: 'list', label: t('orders.list'), icon: 'list' }, { value: 'plan', label: t('orders.timeline'), icon: 'chart-no-axes-gantt' }]" />
<Field label="How soon does it have to work?" group required :error="errors['urgency']">
  <SegmentedControl v-model="urgency" name="urgency" block :options="[{ value: 'low', label: 'Can wait' }, { value: 'high', label: 'Today' }]" />
</Field>
```

## Use something else when

- Other content, or a page of its own behind each: [Tabs](../Tabs/Tabs.md).
- Options that need a line of explanation or a price: [RadioGroup](../RadioGroup/RadioGroup.md), also as
  cards.
- More than five, or long words: [Select](../Select/Select.md).
- On or off: [Switch](../Switch/Switch.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `SegmentedControl.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Icon`, `Field` | for the names of icons; in a form | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `SegmentedControl.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | one of the options' values, or `null` | `null` | without a match no segment is marked |
| `options` | `{ value: string \| number; label: string; icon?: IconName; count?: number; disabled?: boolean }[]` | required | labels of one or two words, already translated; `count` stands muted behind the label |
| `label` | `string` | none | what is chosen here ("View"), for assistive technology; leave it out in a `Field group`, whose label is the name |
| `iconOnly` | `boolean` | `false` | icons alone; each label becomes the tooltip and stays the name. A finger gets no tooltip: only for signs that need no word, a list and tiles |
| `size` | `sm \| md` | `md` | as Button's |
| `block` | `boolean` | `false` | as wide as its box; without it as wide as its words, also in a Field |
| `disabled` | `boolean` | `false` | all of it; one segment through its option |
| `name` | `string` | a generated id | shared by the radios; the agent's handle (D23). Once on the page or in its form: two groups of one name turn each other off |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number`: the option's `value`, in its own type | another option was chosen |

## Keys

Tab reaches the chosen segment and leaves the group, the arrow keys move the choice and select at once.

## Motion

The marker slides to the choice in `--ui-duration-move`; the content it switches is there at once. It slides only
for the person who presses: the choice of an arrow key, of the address or of a push stands there at once.

## Agent

Every radio carries the `name` and its option's `value`: `{ selector: '[name="view"][value="plan"]' }`. The accessible
name is the label, with the count behind it ("Unread 3").

## Gotchas

- All segments are as wide as the widest. One long word makes all of them wide: find a shorter one.
- With too little room (four words with icons on a phone) the icon goes above its word and the word gets
  smaller, by itself. Do not switch to `iconOnly` for that. A word that is still too long breaks, with a hyphen where the
  page's `lang` is right.
- In a row that does not wrap it gives way down to 60 px a segment, then the row is too long: let toolbars wrap. Each needs
  `--ui-control-h` to be hit by a finger, five of them 220 to 240 px; a column that is narrower gets a `Select`.
- `--ui-segments: trough` (soft) draws it without a line, with the plate of the current tab in a groove.
- The choice changes on every arrow key. What loads for long belongs behind a debounce, or in a `Select`.
- A parent that does not take the value gets the old choice back after its turn, and the focus with it.
- A segment that is chosen and `disabled` may stand: the model keeps it and `required` takes it, but a native post leaves it out.
  If it may not stay, empty the model.
- A view is part of the address: bind it to the query, so that reload and Back keep it. There a number is text: make a number of
  it, and take the default for what is no option.
