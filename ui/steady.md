---
name: steady
tier: primitive
group: Modules
line: A second press never runs what took the first one's place
intent: [double click, press twice, accidental press, action replaced under the pointer, held key]
uses: []
livewire: false
status: ready
laws: [fittss-law, postels-law]
---

# steady

`useSteady(what)` for the box around actions that take each other's place: "Submit" becomes "Mark as
paid" under the pointer, "Decline" becomes "Send". A press counts for what stood there when the person
decided to press. A single file, `ui/steady.ts`.

## When to use it

- The next step of a workflow stands where the last one stood.
- A Button whose press puts another Button in its place: a question that opens, a wizard, a card that is answered.

## Use something else when

- The same call sent twice: Button with `loading` takes no second press, and a form sends once with [submit](submit.md).
- A press that cannot be undone: a question first, in a [Dialog](Dialog/Dialog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `steady.ts` | to change it | the rule |

Do not load:

| Skip | Why |
|------|-----|
| `steady.test.ts` | tests are not copied and not needed to use it |

## useSteady

| Argument | What |
|----------|------|
| `what` | a function that names what stands there, for example the labels of the actions; undefined while nothing does: what comes then can be pressed at once |
| `{ fresh: true }` | the box came along with its actions, to the place of another one: the card of the next request, each with a box of its own. It waits from its first moment on |

It gives the listeners for `v-bind` on the box:

```vue
<script setup lang="ts">
const steady = useSteady(() => next.value.map(({ label }) => label).join())
</script>
<template>
  <div v-bind="steady"><Button v-for="each in next" :key="each.key" variant="primary">{{ each.label }}</Button></div>
</template>
```

What does nothing in that box:

| Press | Why |
|-------|-----|
| within `unread` (500 ms) after `what` changed | nobody has read the new label yet |
| begun before `what` changed, let go after it, however late | the finger went down on what stood there before |
| the second click of a double click | it belongs to the first |
| a held Enter or Space on a button | it would press whatever comes next |
| within that time, Ctrl or Cmd with Enter in a Textarea of a form in the box | it sends the form past every button |

## useUnread

A key that runs the action from anywhere on the page (`mod+enter` of [shortcuts](shortcuts.md)) passes every box.
`useUnread(what, { fresh })` takes the same arguments and answers the same question for it:

```ts
const isUnread = useUnread(() => next.value?.label, { fresh: true })
useShortcuts(group, () => [{ keys: 'mod+enter', label: next.value.label, run: () => { if (!isUnread()) void send() } }])
```

## Gotchas

- Is the box inside the form and not around it, hand `steady.onSubmitCapture` to the form.
- The box must stay when its actions change: a `v-if` on it starts anew and forgets the change. Where it cannot stay, `fresh`.
- A press that does nothing leaves the focus where it is: the field that a double click opened can be typed in at once.
- `what` is compared by value: return a text, not a new array each time.
- Put it around actions only. Around a text, the second click of a double click would no longer reach what listens for it.
- Nothing looks disabled in that time, on purpose: a flicker of grey says more than half a second is worth.
