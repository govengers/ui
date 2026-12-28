---
name: Banner
tier: layout
group: Messages
line: Notice that stands as long as its cause does, with what to do and one Button
intent: [banner, alert, callout, notice, error with retry, stale data, maintenance notice, inline message, form error, info box]
uses: [Button, focus, Icon]
livewire: false
status: ready
laws: [cognitive-load, peak-end-rule, selective-attention]
---

# Banner

What happened, what it means, and the one Button that helps. In a page, a card or a dialog it is a quiet tinted
block; `wide` it runs from edge to edge under the top bar. The words are ink, the ground and the sign say how bad it
is. It makes room when it comes and gives it back when it goes.

## When to use it

- A read failed and the last data is still there: above the data, with "Try again".
- A form or a dialog was refused, for a reason that belongs to no single field: above its Buttons.
- A state that lasts: a period still open, an old version on the screen, maintenance tonight (`wide`, in the shell).

## Use something else when

- The outcome of an action that needs no answer: [Toast](../Toast/Toast.md).
- One field is wrong: the `error` of [Field](../Field/Field.md).
- Nothing there to show, or the first load failed: [EmptyState](../EmptyState/EmptyState.md) with its `kind`.
- A notice that has its own piece:
  [ConnectionBanner](../blocks/ConnectionBanner/ConnectionBanner.md),
  [UpdateHint](../blocks/UpdateHint/UpdateHint.md) or
  [ImpersonationBanner](../blocks/ImpersonationBanner/ImpersonationBanner.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Banner.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Button`, `Icon`, `focus` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Banner.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<script setup lang="ts">
import { useFailure } from '@/ui/failure'
import { errorText } from '@/ui/submit'

// Not `orders.error`: the press clears it at once, and the rows are no newer than before.
const { failure, trying } = useFailure(orders)
</script>
<template>
  <Banner :open="failure !== undefined && orders.items.value.length > 0" variant="danger" title="The list is not up to date">
    {{ errorText(failure, t) }}
    <template #action><Button size="sm" :loading="trying" @click="orders.retry()">Try again</Button></template>
  </Banner>
</template>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `variant` | `info \| warning \| danger \| success` | `info` | `danger`: something was stopped or is wrong. `warning`: it goes on, but watch out |
| `title` | `string` | none | what happened, in a few words. Without it the default slot is the whole message |
| `icon` | `IconName` | by variant | |
| `open` | `boolean` | `true` | v-model. It comes and goes with it. With a `v-if` it comes the same way, but goes in one frame |
| `dismissible` | `boolean` | `false` | an X that closes it, also when the page does nothing |
| `wide` | `boolean` | `false` | from edge to edge, without corners, its text on the page's edge: in the `banners` of [AppShell](../AppShell/AppShell.md) |
| `live` | `polite \| assertive \| off` | by variant | how it is read out when it comes: `danger` interrupts, the others wait. `off` for one that stands there from the start |

## Slots

| Slot | Content |
|------|---------|
| default | what it means and what to do, one or two sentences |
| `action` | one `Button` with `size="sm"`, beside the middle of the words. Under 28rem it stands below them, and a long label takes two lines |

## Events

| Event | Payload | When |
|-------|---------|------|
| `dismiss` | none | the X was pressed; `open` is false already |

## Motion

What stands below slides down and up in `--ui-duration-move`, the parent's gap included, and the words fade. One that is
there with the page stands still; one that comes later slides, whether by `open` or by a `v-if`. Reduced motion: the
room is there at once, the fade stays.

## Agent

A `role="alert"` or `role="status"` region. The Button carries `data-action` when it changes something.

## Gotchas

- Bind `open` rather than `v-if`: the region that is read out is then on the page before its words are, which is what
  screen readers need, and what stands below slides back up.
- Its ground is a tint of what it lies on, so it shows on a card as on the page, and what it is laid over shows through:
  there give it one by a class, `border-radius: var(--ui-radius-control); background: var(--ui-bg)`. `wide` it is opaque, on `--ui-bg`: it can stick over the page. A look may make it a dark board with a lit title (`--ui-banner-lit`, `signal`): what you put into
  the slots then takes the night half of every token, so use tokens there and no colour of your own.
- When it goes with the focus in it (on its X, on "Try again"), the next control of the page takes the focus.
- `danger` means that something failed. While a first read is on its way nothing has: that is a [Skeleton](../Skeleton/Skeleton.md).
- One at a time in one place. Two causes at once: show the worse one.
- Say what to do, not only what is wrong: "Check the last four digits", not "Invalid input".
- In a parent with `display: grid` and a `gap` the gap goes in one frame; in a flex column it slides along.
