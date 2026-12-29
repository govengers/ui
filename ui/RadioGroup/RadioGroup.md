---
name: RadioGroup
tier: primitive
group: Input
line: One choice out of a few, all in view, as a list, cards or pictures
intent: [radio buttons, single choice, radio group, choose one, option list, theme choice, choice cards, radio cards, plan picker, pricing options]
uses: [Field]
livewire: false
status: ready
laws: [hicks-law, fittss-law, jakobs-law]
---

# RadioGroup

Native radios under one `name`, drawn with CSS like `Checkbox`, one label per option with an optional
muted description and a short fact at the far end. `layout="cards"` frames them side by side for a
choice people compare. Emits the chosen option's own value, a number stays a number. The one radio piece
(D95): wrap it in `Field group`, which gives the legend, the hint and the error.

## When to use it

- Up to about five short options where seeing them all helps: a theme, terms of payment, a reason.
- As cards when the choice has weight and is compared: a delivery with its price, a plan, a layout with
  its picture. Two to four of them.
- As pictures when the choice is how something looks: a theme, a layout, a cover. Up to about eight.
- In a `Field` with `group`, and with a default already chosen.

```vue
<Field :label="t('order.delivery')" group>
  <RadioGroup
    v-model="delivery" name="delivery" layout="cards"
    :options="ways.map(way => ({ value: way.id, label: way.name, description: way.arrives, detail: formatCurrency(way.price, locale, 'EUR') }))"
  />
</Field>
```

## Use something else when

- More options or long labels: [Select](../Select/Select.md), from about 15 on
  [Combobox](../Combobox/Combobox.md).
- A yes or no: [Checkbox](../Checkbox/Checkbox.md) (saved with the form) or
  [Switch](../Switch/Switch.md) (applies at once).
- Two to five short words side by side: [SegmentedControl](../SegmentedControl/SegmentedControl.md).
- Changing the view instead of a value: [Tabs](../Tabs/Tabs.md).
- A choice nobody changes here: a line in a [DescriptionList](../DescriptionList/DescriptionList.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `RadioGroup.vue` | to use it: skim; to change it: read | the behaviour |
| the card of `Field` | when its props show up here | the legend, hint and error around the group |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `RadioGroup.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null` | `null` | the checked option's `value`: a default where one is right, `null` where the person has to decide, with `required` on the Field |
| `options` | `{ value: string \| number; label: string; description?: string; detail?: string; disabled?: boolean }[]` | required | texts are already translated; `description` is a second, muted line, also the reason why it cannot be chosen; `detail` is a price, a date or a number at the far end, under the label where both have no room |
| `layout` | `list \| cards \| pictures` | `list` | `pictures`: the `extra` slot is a picture with a frame, its name under it, four beside each other at most and three on a phone; four go two and two where they have no room in one row. What the picture shows and its name does not say belongs in `description`, or in the `aria-label` of a picture with `role="img"`. `cards`: side by side when each gets 12rem (9rem when it holds a picture and its name alone), else all of them one under the other, never two and one left over |
| `name` | `string` | a generated id | shared by every radio; the agent's handle (D23), always set it in forms. Once on the page or in its form: two groups of one name turn each other off |
| `disabled` | `boolean` | `false` | disables every option |

## Slots

| Slot | Content |
|------|---------|
| `extra` | more about an option under its text, with `{ option, checked }`: a picture, a list of what is in it. Nothing to press: it lies in the option's label. Read out with the option's description; a picture that says nothing has `aria-hidden` |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| number`: the option's `value`, in its original type | another option was chosen |

## Motion

The dot grows with `--ui-ease-spring` while the old one shrinks; a card changes ground and line in `--ui-duration-fast`.
Only for the person who presses: what an arrow key or a push changes is there at once. Under reduced motion it fades.

## Agent

Every radio carries the group's `name` and its option's `value`; its accessible name is the
option's label alone (`aria-labelledby`), detail and description are its description. The driver picks
an option with a click on `{ selector: '[name="theme"][value="dark"]' }` or on the label's text;
a `{ field: 'theme' }` target reaches the first radio only. Attributes land on the root `<div>`.

## Gotchas

- No role on the root: the `fieldset` and `legend` of `Field group` name the group (APG, Radio
  Group pattern). Without a Field, a radio group has no name.
- The arrow keys move the choice and select it at once, Tab enters at the checked radio and
  leaves the group: that is the browser's, not this piece's. A change therefore fires on every
  arrow press: save it with the form, or wait until the person has stopped, and take only the last answer.
- A default selection where one is right: with `null` no radio is checked, Tab lands on the first one and the
  user cannot return to "nothing chosen".
- `Field group required` puts `required` on every radio: assistive technology says the choice is
  required, and a group left at `null` is refused on submit and paints its circles red through
  `:user-invalid` (D95). With a default that is one of the options it never fails; a value that is not
  offered any more leaves every circle empty.
- Without `options` there is no radio, so `required` refuses nothing either: the page says why there is nothing to choose and
  offers to load it again.
- The DOM follows `modelValue`, not the click: a parent that does not take the emitted value gets
  the previous radio checked again after its turn (a refused or pending change), and the focus goes back with it. Say why in the
  Field's `warning`: its `error` paints the choice red that is right.
- An option that is chosen and `disabled` may stand, a tariff that is not sold any more: the model keeps it and `required`
  takes it, but a native post leaves it out. If it may not stay, empty the model.
- The Field's error marks every radio `aria-invalid` and paints the chosen one red, for it is the choice
  that is wrong; with none chosen it paints all that can be chosen. The sentence itself reaches assistive technology
  through the Field's alert and the fieldset's description.
- The rows are a control's height (`--ui-control-h`), 44 px on coarse pointers (D49). In a list the options stand one
  under the other, never side by side: the eye cannot tell which circle belongs to which word.
- `cards` inside a `Card` is a box in a box: put the group on the page or in a panel without a frame.
