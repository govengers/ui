---
name: Toast
tier: primitive
group: Messages
line: Short message after an action, with Undo where it helps
intent: [snackbar, notification, flash message, undo, toast, saved message, transient feedback, export progress, background job]
uses: [Button, Icon, focus, format, modal, shortcuts, swipe, tempo]
livewire: false
status: ready
laws: [peak-end-rule, selective-attention]
---

# Toast

Says how something went: "Invoice 2026-0042 sent". `toast()` in `toast.ts` takes a message from anywhere; `Toast.vue`
is the host that shows it. **Mount the host once, in the application's frame**, next to the `RouterView`.

## When to use it

- The outcome of what the person just did, seen in passing.
- Work that goes on without them: an export, an upload, and how it ended.

## Use something else when

- What was done can be taken back: `change()` of [undo](../undo.md) does it and offers it here.
- A form was refused: the `error` of [Field](../Field/Field.md), [Dialog](../Dialog/Dialog.md) or
  [Sheet](../Sheet/Sheet.md), where the person looks.
- A state that lasts, "offline", "read only": [Banner](../Banner/Banner.md).
- News that waits for the person: [NotificationInbox](../blocks/NotificationInbox/NotificationInbox.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `toast.ts` | to use it: skim | the options |
| `Toast.vue`, `ToastStrip.vue` | to change it: read | the host; one toast |
| `clock.ts`, `room.ts`, `stand.ts`, `reach.ts`, `voice.ts` | to change it: read | the time; how many; the place; the keyboard; the screen reader |

Do not load:

| Skip | Why |
|------|-----|
| `Toast.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Example

```vue
<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Button from '@/ui/Button/Button.vue'
import { errorText } from '@/ui/submit'
import { toast } from '@/ui/Toast/toast'
import Toast from '@/ui/Toast/Toast.vue'

const { t } = useI18n()
async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(location.href)
    toast({ message: 'Link copied', variant: 'success' })
  } catch (failure) {
    toast({ message: 'The link was not copied', detail: errorText(failure, t), variant: 'danger' })
  }
}
</script>

<template>
  <Button @click="copyLink">Copy link</Button>
  <!-- Once, in src/App.vue beside the RouterView. A project made with start has it there: leave it out here. -->
  <Toast />
</template>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `preview` | `ToastOptions[]` | none | shows these in the page flow, without a time, beside the queue; the X takes one away, after the last all are back. Docs and previews only |

## toast.ts

```ts
toast({ message: `Invoice ${id} sent`, variant: 'success' })

const key = `export-${jobId}` // one job, one toast: two exports at once are two
toast({ key, message: 'Exporting 128 invoices', busy: true })
try {
  const file = await exportInvoices()
  toast({ key, message: 'The export is ready', variant: 'success', action: { label: 'Download', run: () => save(file) } })
} catch (failure) {
  // Without this the turning mark never stops.
  toast({ key, message: 'The export failed', detail: errorText(failure, t), variant: 'danger' })
}
```

| Option | Type | Default | Notes |
|--------|------|---------|-------|
| `message` | `string` | required | what happened, with the name of the thing |
| `detail` | `string` | none | a second line: the reason, the part that did not work |
| `variant` | `neutral \| success \| warning \| danger` | `neutral` | the mark in front; `danger` is read out at once |
| `busy` | `boolean` | `false` | it goes on: a turning mark, until a toast with the same `key` says how it ended |
| `key` | `string` | see Notes | one thing, one toast: the next one with this key takes the place of the last. Without a key, the same `variant`, `message` and `detail` said twice stand there once, a refusal with "2 times"; one with an `action` never, because each Undo takes back something else |
| `duration` | `number` | see Time | milliseconds; also for one that would stay |
| `link` | `{ text, to }` | none | these words of the message lead there: the folder it was filed in, the record that was made. A press leaves the toast open; it has its five seconds like others, so with the only way to something give it `duration: Infinity` |
| `action` | `{ label, run }` | none | one follow-up; running it closes the toast |

`toast()` answers with an id; `dismiss(id)` closes that one when its cause is gone. News with the same `key` keeps the id: who dismisses the busy one in a
`finally` takes the result away as well. `toasts` is the queue, to read.

## Time

Five seconds, longer for a long text (70 ms per character). One that is busy, has an action, warns or is an error stays
until it is closed (WCAG 2.2.1), unless `duration` says otherwise. The time stands under a mouse, under a finger, with the focus inside and in a tab nobody
sees, and starts anew with news in its place.

## How many

Three are on the screen, two on a phone, fewer where they would take more than 60 percent of its height (large text, long
reasons): the newest always, then errors, then the others. The rest waits, loses no time, and is counted in a row over them that
shows them all or closes them all. One that is higher than the screen, or than what the keyboard of a phone leaves, scrolls.

## Where

Bottom right, 24rem wide at most, on phones from edge to edge, above the phone bar (`--ui-sticky-bottom`), an `ActionBar` that
floats, however many lines its words take, a dock, the keyboard, the Buttons of an `ActionBar` that rest at the end of a form
there, those of a `PaneFoot` or of a `DetailDrawer` beside its list, the field of a [Composer](../blocks/Composer/Composer.md),
the bar of what is ticked in a `Table` or an `ItemList`, and the bar of a narrow [Diff](../blocks/Diff/Diff.md), also when they
come later, with the next page. A bar of the page's own says `data-toasts-above` and is measured like these; what is no element,
or on the screen in one look only, is added to `--ui-toast-lift` on `<html>`. Where the answer of the reader stands at the end of
the pane on the right, the toasts go over the list beside it: `--ui-toast-dock` is the width they leave free there, `--ui-toast-w`
the most they take (24rem). Over everything else, in the top layer. While a `Dialog` or `Sheet` is open the toasts are inside it,
can be pressed, and go to the corner or the edge that the panel leaves free. The first one comes in at its place; when something
comes under one that stands there already, it goes over it once, however much of the page changes meanwhile.

## Motion

A new one comes in from its edge over a small step, one that goes fades, and the others close up, `--ui-duration` at most.
The row over them that counts the rest travels with them from where it was pressed. With reduced motion nothing travels.
What is just leaving below it, the bar of ticked rows after its Button was pressed, counts as gone: the toast comes in at the place where it stays.

## Keys

- F6 goes to the newest one that has an action, also when it waits for room, else to the newest on the screen, and back;
  also out of a field. It stands in the list of [shortcuts](../shortcuts.md).
- Escape goes back and closes nothing, neither the toast nor the dialog around it.
- Closed by keyboard, the next toast takes the focus as a whole, so a second Enter closes nothing; after the last one, and
  after an action, it returns to where it was.
- A finger pushes a toast to either side. A double click is one press: it does not reach the toast that slides after,
  nor an action that came into the place of the pressed one less than half a second ago.
- Other words or another action in a toast that holds the focus: the toast itself takes it, so that Enter does nothing nobody
  has read. Tab goes on to its button.

## Slots

None.

## Events

None; an action runs its own `run`.

## Agent

Its words are read out: `role="alert"` for errors, `role="status"` for the rest. The driver reads the outcome of an action
there while it is said, for four seconds; one that still stands is a group in the region "Notifications", with its Buttons. Whatever an action in a toast does has to be
possible elsewhere, too.

## Gotchas

- `toast.ts` translates nothing: the message comes from the page's `messages.ts`.
- Name the thing and the outcome, not "Done"; an error says what failed and what to do.
- In a look whose Banner is a dark board (`--ui-banner-lit`, `signal`) a toast is one, too, by day as well.
- On a phone a message that stays lies over the end of the page, which cannot be scrolled any further. Buttons that stand there without a bar
  get `data-toasts-above`.
- A modal that does not open through [`useModal`](../modal.md) covers the toasts, and they cannot be pressed.
