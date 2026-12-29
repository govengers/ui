---
name: Switch
tier: primitive
group: Input
line: On and off for a setting that applies at once, with the wait and the refusal of the server
intent: [toggle, feature flag, switch, on off, enable setting, feature flag toggle, settings row, optimistic toggle]
uses: [Icon, Field, submit]
livewire: false
status: ready
laws: [mental-model, doherty-threshold]
---

# Switch

An on/off setting that applies at once: a `<button role="switch">` with a track, a thumb and a
label. Give it `save` and it does the waiting: the thumb moves at every press, a ring turns in it while the
server takes its time, with "Saving" beside the label, and when the server refuses it goes back and says why. Off is an empty outline and on a
filled shape, so the two are told apart without the colour.

## When to use it

- The press itself is the save: a notification on or off, a feature for the workspace.
- Several of them as rows of settings: `label-side="start"`, one under the other in a `Card`.

```vue
<Card title="Notifications">
  <Switch
    v-for="setting in settings" :key="setting.key" :model-value="stored[setting.key]" :name="setting.key" label-side="start"
    :label="setting.label" :description="setting.what" data-action="updateSettings"
    :save="value => connection.call(calls.updateSettings, {}, { [setting.key]: value })"
  />
</Card>
```

## Use something else when

- A choice that is saved with the rest of a form: [Checkbox](../Checkbox/Checkbox.md).
- More than two states: [SegmentedControl](../SegmentedControl/SegmentedControl.md) or
  [RadioGroup](../RadioGroup/RadioGroup.md).
- Something that happens once: [Button](../Button/Button.md).
- A state nobody changes here: a line in a [DescriptionList](../DescriptionList/DescriptionList.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Switch.vue` | to use it: skim; to change it: read | the behaviour |
| the card of `submit` | when the sentence of a refusal matters | how a failure becomes words |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Switch.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | the stored state |
| `label` | `string` | none | the default slot overrides it |
| `description` | `string` | none | a second, muted line: what it does, or why it cannot be changed (`aria-describedby`) |
| `save` | `(value: boolean) => Promise<unknown>` | none | stores the new state and rejects when it could not, also when no answer comes in time; `update:modelValue` comes after the yes |
| `labelSide` | `start \| end` | `end` | `start`: a row of settings as wide as its box, words first, the switch at the far end, a line between two rows |
| `size` | `sm \| md` | `md` | the track only; the target is a control's height, 44 px on coarse pointers |
| `disabled` | `boolean` | `false` | the switch fades, the words stay readable |
| `name` | `string` | none | renders a hidden input posting `true` or `false` |

## Slots

| Slot | Content |
|------|---------|
| default | the label, when it needs markup |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `boolean` | without `save` at the press, with it once the server said yes |

## Motion

The thumb travels with `--ui-ease-spring` and gives a little under the press; a refusal takes the same way back. What
somebody else changes stands there at once, so a page of settings never twitches. The ring in the thumb
and the word beside the label come after `--ui-loading-delay`; under reduced motion the ring stands still. Under reduced motion only the colours fade. The
thumb is the light part in both themes; in the dark the ground is a deeper accent with the accent as its line.

## Agent

The button is the target: `data-action`, `aria-label` and every other attribute land on it, `class` and
`style` on the row. A switch that saves at once carries `data-action="<livewire call name>"` (D23). While it
saves it has `aria-busy="true"`; a refusal is a `role="alert"` under it, which begins with the label for those who hear it. Of several
switches the `name` tells which one: `[data-field="saturday"]` is the button, `[name="saturday"]` the hidden input. An `aria-label` or
`aria-labelledby` goes before the label.

## Gotchas

- Pressed again while it saves, the last press counts: `save` is called once more after the answer, or not
  at all when it ends where it began. Two calls never run side by side. The last press is also sent when the first call got no
  answer, and when the row goes meanwhile.
- Refused on the way back (on is stored, off is not), it shows what the server took last.
- One Switch that comes to stand for another record gets a `:key` with the record's id, or a call that is still
  running answers for the wrong one.
- With `save` do not also save in `@update:model-value`: it has been stored by then.
- Bound to live data, `modelValue` follows the push. The Switch keeps showing what was asked for until then,
  10 s at most, longer than a lost connection takes to come back; after that it shows the model again.
- The sentence of a refusal comes from `submit`: what the server says about the field `name`, else its own message when it
  wrote one for people.
- Alone at the end of a row, with an `aria-label`: `label-side="start"` too, so that it stands on the edge. A refusal stands under
  it, in its column: give that column `auto` or 12rem, not the width of the switch.
- Rows in one column need no gap: each brings its height, and the line stands between two that touch.
- Without `label`, slot, `aria-label`, `aria-labelledby` or a `Field` around it the switch has no accessible name. In a
  column of switches the head of the column says what on means ("Takes bookings"), for the eye.
- The hidden input posts `false` too, unlike a checkbox, which posts nothing when off, and the stored state
  while a call runs. A disabled switch posts nothing.
