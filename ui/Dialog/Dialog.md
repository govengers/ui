---
name: Dialog
tier: primitive
group: Overlays
line: Modal window for a decision or a short form
intent: [confirm, popup, alert dialog, dialog, modal, confirmation, delete confirm, form dialog, unsaved changes, type to confirm]
uses: [beyond, Button, Field, focus, Icon, Input, media, modal, submit, swipe]
livewire: false
status: ready
laws: [fittss-law, flow, jakobs-law, law-of-common-region, occams-razor, serial-position-effect]
---

# Dialog

A modal dialog on the native `<dialog>`: a title, a body that scrolls, and the actions, which stay in view
while the body scrolls. In the middle of a wide screen, from the bottom on a phone. It holds a form, says why a call failed, and asks
before typed text is lost. `useConfirm()` is the same for a question: one call, no markup.

## When to use it

- Something has to be decided before going on.
- A form of up to about four fields that belongs to the page behind it.
- Before something nobody can take back: `useConfirm()`.

## Use something else when

- Something to read beside the page, or a longer form: [Sheet](../Sheet/Sheet.md).
- An act that can be undone: do it with [undo](../undo.md), without a question.
- More than two or three steps: a page with a [Stepper](../blocks/Stepper/Stepper.md). A short one works in here, see below.
- A few choices beside their trigger: [Menu](../Menu/Menu.md) or [Popover](../Popover/Popover.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Dialog.vue`, `place.ts` | to use it: skim; to change it: read | size and props; where it stands |
| `DialogFrame.vue`, `panel.ts`, `pull.ts` | to change it: read | head, body, foot, the question before text is lost, the pull of a finger; shared with `Sheet` |
| `confirm.ts` | to use `useConfirm()`: skim | the type of a question; `Confirm.vue` draws it and is never used by itself |
| `ui/submit.md` | for a dialog with a form | `form`, `busy`, `error` come from there |

Do not load:

| Skip | Why |
|------|-----|
| `Dialog.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## A question

`title` and `action` are all it needs. The invoice, its texts and `calls.voidInvoice` are an example's; a new project can ask with `calls.deleteFile`.

```ts
import { calls } from '@/api/api'
import { useLiveConnection } from '@/api/vue'
import { useConfirm } from '@/ui/Dialog/confirm'

const confirm = useConfirm()
const connection = useLiveConnection()

// Taken out here: what is asked about is what is voided, whatever comes into the row meanwhile.
const voidInvoice = ({ id, number, customer }: Invoice) => confirm({
  title: t('invoices.voidTitle', { number }),   // Void invoice 2026-0417?
  text: t('invoices.voidText', { customer }),   // Bo Li gets a cancellation by mail.
  action: t('invoices.void'),                   // Void invoice
  danger: true,
  call: 'voidInvoice',
  run: () => connection.value.call(calls.voidInvoice, { id }, undefined),
})
```

It answers `true` once `run` went through, `false` when the person did not want to. While `run` is on its way
nothing closes the dialog; when it is refused, the reason stands above the buttons and the same button tries again. The
reason is the server's own sentence where the rejection carries a `status` below 500 and a `message` that is one: two
words or more, a capital or a number at the start and a full stop at the end ("Bo Li has paid it already."), else a general one for its status ([errorText](../submit.md)). A second question, asked while the first
still runs, lies over it.

| Field | What |
|-------|------|
| `title` | names act and object, ends in a question mark |
| `text` | what follows from it: who is told, what goes with it |
| `action` | the button, the act in the words of the title; never "OK" or "Yes" |
| `cancel` | the harmless answer, where "Cancel" could mean the act: "Keep the booking" |
| `danger` | it cannot be taken back: a red button, announced as an alert |
| `call` | `data-action` of the button |
| `type` | what has to be typed first, the name of the thing: for what costs dearly. Empty, because the thing has no name, the words of `action` are typed |
| `run` | does it; rejects with the reason: `{ status: 409, message: 'Bo Li has paid it already.' }`. Whatever it answers else counts as done, `false` too |

## A form

```vue
<script setup lang="ts">
const { form, busy, error, errors } = useSubmit(async () => {
  await renameSupplier(supplier.id, name.value)
  open.value = false
})
</script>
<template>
  <Dialog v-model="open" title="Rename supplier" :form="form" :busy="busy" :error="error">
    <Field label="Name" :error="errors.name" required><Input v-model="name" name="name" /></Field>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">Cancel</Button>
      <Button type="submit" variant="primary" data-action="renameSupplier" :loading="busy">Rename</Button>
    </template>
  </Dialog>
</template>
```

With `form`, Enter in a field sends it, and closing asks "Discard what you typed?" when a field holds something
else than before the person touched it. Going back into a field, by press or with Tab, is an answer, too. The page's own `open = false` asks nothing.
The browser's Back, also to another tab of the same page, and any other way to another page wait for the same answer, where the dialog belongs to the page and not to the
frame of the application; a reload or a closed tab gets the browser's own question.

**In steps**: a [Stepper](../blocks/Stepper/Stepper.md) as the body, without `form` and without the `actions` slot. It brings its own form
and its own buttons, so say with `dirty` when something would be lost, and hand on its `busy`, or the dialog closes while the
last step is being sent: `<Stepper ref="stepper" ... />` and `:busy="stepper?.busy"`. Its step and what was typed are
the page's and outlive the dialog, also after Discard. The function that opens it sets all three back, or the next person is
invited with the address of the last one:

```ts
function invite() {
  Object.assign(guest, { mail: '', role: 'receipts' })
  step.value = 'who' // v-model of the Stepper
  round.value += 1   // :key of the Stepper: its errors go
  open.value = true
}
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state |
| `title` | `string` | required | the heading and the accessible name; stays the name when the `header` slot replaces the heading |
| `description` | `string` | none | a line under the title, read out with it |
| `size` | `sm \| md \| lg \| xl` | `md` | 24, 32, 48 or 64rem wide: a question, a short form, a text to read, something to choose from. A phone gives all its width |
| `variant` | `default \| danger` | `default` | `danger`: a warning mark before the title, announced as an alert |
| `form` | `Submission['form']` | none | `form` of [`useSubmit`](../submit.md): body and actions stand in one `<form>` |
| `busy` | `boolean` | `false` | the call runs: nothing closes it, and the body takes no input until the answer is there. Together with the Button's `loading` |
| `error` | `string` | none | why the call failed, above the actions |
| `dirty` | `boolean` | with `form` it finds out | something would be lost: closing asks first. `false`: never asks |
| `persistent` | `boolean` | `false` | no X; Escape, a press beside it and the browser's Back do nothing: the actions are the only way out |
| `inline` | `boolean` | `false` | open in the page flow, no modal, without the X; docs and previews only |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| default | | the body; it scrolls when it is taller than the screen |
| `header` | | in place of the heading; the X stays |
| `actions` | `{ close }` | the Buttons, the harmless one first, the act last. `close` for Cancel: it asks when something would be lost. A `<p>` among them says why the act is not possible yet; on a phone it stands above them |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `false` | the person closed it |
| `close` | none | it closed, whoever did it; not when the page it stands in goes |

## Where it stands

In the middle of the screen; asked from a [Sheet](../Sheet/Sheet.md) that is wider than it, over that sheet. Its upper edge stays where it
was when it opened: an error or a longer list makes it grow downwards. On a phone it comes from the bottom, and a finger pulls it down again.

A look can make its head a band (`--ui-modal-head`, with `--ui-modal-head-scheme: dark` for a dark one by day), as `signal` and
`harbour` do; a Sheet has the same head.

## Keys

| Key | Does |
|-----|------|
| Enter | in a field, with `form`: sends it |
| Escape | closes it; on the question about typed text it goes back to the field |
| Arrows, Space, Page Down | in a body that is only text and longer than its place: scroll it |

The first focus goes to the first field, in a question to the harmless answer, and in a long text to the text; to the dialog itself on a touch
screen, where a field would call the keyboard, and when the first control is out of sight. `autofocus` on
an element overrules it, see [modal](../modal.md).

## Motion

`.ui-modal` in `ui/motion.css`: it rises a little and fades in; on a phone it slides up from the edge. It leaves the
same way, faster. Head and foot get a line and a shadow only while something lies under them. Pulled down, the page behind it comes back as
far as the panel is gone.

## Texts

`ui.close`, `ui.cancel`, `ui.discardAsk`, `ui.discard`, `ui.keepEditing`, `ui.confirmType`, `ui.confirmTypeWrong`.

## Agent

The button that acts carries the `data-action` of its call. The one that opens the dialog may carry the same name, as in the recipes: a tour finds the
way in by it, and an agent then pauses there, too. A plan aims at the one that acts with `{ selector: 'dialog[open] [data-action="voidInvoice"]' }`. The dialog is found by role `dialog` (`alertdialog` with `danger`) and its title. Its error
is a `role="alert"`.

## Gotchas

- Close it after the call went through, not before: `busy` holds it against Escape, the X and a press beside it, `error` says why it did not. The page's own
  `open = false` closes it all the same, so its Cancel is `:disabled="busy"`.
- Keep what it shows until it opens again. It is visible for a moment after it closed: a title that is emptied
  with the model reads "Delete 0 customers?" on the way out. `useConfirm()` takes care of that by itself. A secret is
  cleared all the same.
- Fields without a `name` are not seen by the question about typed text.
- The body keeps 12rem, 30 percent of the screen or its own height, whichever is least. Where head and foot leave less than that (a phone on its side, very large text)
  the whole panel scrolls.
- A finger pulls it by its head and, once the body is at its start, by the body. Not from a field, a slider or something with
  `touch-action: none`: a piece that takes a drag itself sets that.
- Something sticky in the body stops at its edges: it sets `--ui-sticky-top` and `--ui-sticky-bottom` there.
- `useConfirm()` is called in the setup of a component. Leaving the page answers an open question with `false`. One that was
  said yes to answers as its `run` ends, also after the page is gone: what follows it must not need the page.
