---
name: Slider
tier: primitive
group: Input
line: A number between two ends set by dragging, or two of them for a range, with its value beside it
intent: [slider, range slider, range input, two thumbs, price range, from to slider, percentage, threshold, volume]
uses: [Field]
livewire: false
status: ready
laws: [fittss-law, doherty-threshold]
---

# Slider

A number somewhere between two ends, on a native range input: drag, press the track, or use the arrow
keys. A pair as the model gives two thumbs on one track. The value stands beside it in the words of
`format`, and where zero lies between the ends the fill starts at zero.

## When to use it

- The feel matters more than the exact figure, and something changes while it moves: a discount with the
  margin under it, a threshold with the number of hits.
- A range over a list: a price from and to, with `bins` that show where the entries lie.
- A few steps in an order: short, normal, long.

```vue
<Field :label="t('offer.discount')">
  <Slider v-model="discount" name="discount" :max="30" :ticks="[0, 10, 20, 30]" :format="value => formatPercent(value / 100, locale)" />
</Field>
<Field :label="t('rooms.price')" group>
  <Slider v-model="price" name="price" :min="50" :max="250" :step="5" :bins="rooms.perPrice" @change="load"
    :format="value => formatCurrency(value, locale, 'EUR', { maximumFractionDigits: 0 })" />
</Field>
```

## Use something else when

- An exact figure somebody knows already: [NumberField](../NumberField/NumberField.md). Both on one value,
  when a figure is felt first and then settled: a `Field` with `group`, the Slider with `hide-value`, an `aria-label` each.
- Up to five choices without an order: [SegmentedControl](../SegmentedControl/SegmentedControl.md) or
  [RadioGroup](../RadioGroup/RadioGroup.md).
- How far something has come: [ProgressRing](../ProgressRing/ProgressRing.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Slider.vue`, `thumbs.ts` | to use it: skim; to change it: read | the drawing; what a pointer and a key do |
| the card of `Field` | when its props show up here | label, hint and error |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Slider.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `number \| [number, number]` | required | a pair makes two thumbs, from and to |
| `min` | `number` | `0` | where the track begins |
| `max` | `number` | `100` | where it ends |
| `step` | `number` | `1` | |
| `ticks` | `(number \| { value: number; label: string })[]` | none | marks under the track, in the order of their values; a number is written by `format` and never broken, a word breaks where the next one begins. A press on either goes to exactly that value. Five at most, fewer on a phone, and none so close to its neighbour that both have no room |
| `bins` | `number[]` | none | how many lie in each of so many equal parts from `min` to `max`, drawn over the track, those in the chosen part in the accent and the others in `--ui-chart-quiet`; one that is not empty is 6% high at least; 10 to 30 of them, counted by the server. With a `step` as wide as a part, or some of them, no bar is chosen in half |
| `format` | `(value: number) => string` | the number in the page's language | shown beside the track and said by a screen reader |
| `hideValue` | `boolean` | `false` | the page shows the value itself |
| `disabled` | `boolean` | `false` | |
| `name` | `string` | none | the agent's handle (D23); of two thumbs both have it and post in order |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `number \| [number, number]` | while it moves |
| `change` | `number \| [number, number]` | once it rests, after a drag or when the key is let go: save or load here, and take only the last answer. Not when it rests where it was, or when somebody else has set it meanwhile |

## Keys

The arrow keys go one step, Page up and Page down about a tenth, Home and End to the ends. Of two thumbs
each has its place in the tab order and stops at the other. Two on one place stand a little apart, so that both are seen, and a pointer
draws them apart either way, whichever it has hit.

## Motion

The thumb is where the finger is, without delay. A swipe up or down that starts on it scrolls the page, and the value goes back
unless it has been set from elsewhere meanwhile. Held it fills in the first frame and grows a little with `--ui-ease-spring`.

## Agent

A native `slider`: name from the Field, value as `aria-valuetext`. Set it with
`{ selector: '[name="discount"]' }`; of two thumbs with `[name="price"][data-thumb="from"]` and `"to"`. Neither names the other as its limit:
`aria-valuemax` does not belong on a native range, and another `max` would change its scale. Attributes land on the
input, `class` and `style` on the row.

## Gotchas

- Two thumbs belong in a `Field` with `group`: the legend names both, each says "From" or "To".
- `bins` is a drawing for the eye and is not said. Write the number of hits beside the Slider, and say it in a hidden `role="status"` on `change`,
  not at every step.
- `update:modelValue` comes many times a second. Work out figures from it; calls to a server go to `change`. When the server
  refuses, set the model back to what is stored and say why in the Field's `warning`: the thumb stands on the truth, and the next
  drag is a change again.
- The track keeps 8rem: where large text or a narrow column leave less, the value goes under it; two long amounts
  stand one under the other there.
- The value keeps the room of its longest end, so the track does not move while the digits change. A `format` that
  is longer in between moves it.
- Alone, without a `Field`, it needs an `aria-label`; of two thumbs that is the name of both together.
- A value between two steps or outside the ends is written as it is and the thumb stands beside it; the next key goes on from the nearest step, which is
  also what a native post sends.
  Give the Slider the same step as a NumberField on the same value.
