---
name: modal
tier: primitive
group: Modules
line: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled
intent: [modal behaviour, focus trap, scroll lock, escape, backdrop, double click, busy dialog, stacked dialogs, lightbox, native dialog]
uses: [focus]
livewire: false
status: ready
laws: [flow, postels-law]
---

# modal

What every modal `<dialog>` needs beside the platform. `useModal(dialog, open, options)` drives
`showModal()` and `close()` from a model, plays the way out in every browser, keeps the page from
scrolling, lets one press act once and hands the focus back. A file, `ui/modal.ts`, with [focus](focus.md) beside it; `Dialog` and
`Sheet` are its parts and looks.

## When to use it

- A new modal piece: a lightbox, a palette, a full-screen form on phones.

## Use something else when

- A decision or a short form: [Dialog](Dialog/Dialog.md).
- Something longer beside the page: [Sheet](Sheet/Sheet.md).
- A panel at its trigger that blocks nothing: [Popover](Popover/Popover.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `modal.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/motion.css`, `.ui-modal`, `.ui-sheet` | for the way in and out | the classes read `data-closing` |

Do not load:

| Skip | Why |
|------|-----|
| `modal.demo.vue`, `modal.test.ts` | demo and tests are not copied and not needed to use it |

## useModal

`useModal(element, open, options)`: `element` is the template ref of the `<dialog>`, `open` a writable
ref, in a piece `defineModel<boolean>({ default: false })`.

| Option | What |
|--------|------|
| `busy` | a call runs: Escape, a press on the ground and `close()` do nothing until it is over. The page can still close it through the model |
| `persistent` | Escape and the ground do nothing; the buttons are the only way out |
| `inline` | stands open in the page, no modal: a preview |
| `mayClose` | asked when the person closes it; `false`, or a promise of it, keeps it open (unsaved text). So does one that throws, and an answer that comes after it was closed and opened again counts for nothing. A page that puts another record into an open dialog gives the dialog the `key` of the record |
| `closed` | it closed, whoever did it; not when the component that holds it goes |

`busy`, `persistent` and `inline` take a value, a ref or a function. The answer:

| Field | What |
|-------|------|
| `bind` | for the `<dialog>`: `v-bind="bind"` |
| `close()` | the person closes it (the X, Cancel) |

```vue
<script setup lang="ts">
const open = defineModel<boolean>({ default: false })
const dialog = ref<HTMLDialogElement | null>(null)
const { bind, close } = useModal(dialog, open, { busy: () => props.busy })
</script>
<template>
  <dialog ref="dialog" class="ui-modal" aria-label="Page 3 of the contract" v-bind="bind">
    <Button data-modal-close label="Close" @click="close">...</Button>
  </dialog>
</template>
```

`topModal` is a computed ref: `topModal.value` is the `<dialog>` on top, or null. What has to stay usable over a modal (a toast) must stand
inside it: the rest of the page is inert. `modalUnder(dialog)` is the one that lies below it, or undefined. `onKeyboard(run)` says how many pixels of the bottom the keyboard
of a phone covers, now and whenever that changes, and answers with what ends it; nothing while the page is zoomed in, where the browser
says only how much of it is seen. `swallowRest()` drops the
repeats of the key that is down and the rest of a double click or a double tap, when the focus has just moved. `followPresses()`,
in the setup of a component that makes its modal only when it is asked for (`useConfirm`), remembers the pressed button: Safari
gives it no focus.

## Keys

- Escape and the back gesture of a phone close the upper modal.
- The first focus: an element with `autofocus` that can take it; else a box with `data-modal-text` that scrolls and holds no control, so that the
  arrow keys move the text; else the first control that is not the X
  (`data-modal-close`); the dialog itself when that control is out of sight, or is a text field on a
  touch screen, whose keyboard would cover what just opened.
- On closing the focus returns to the opener; when that is gone, to the next sensible element
  ([focus](focus.md)).

## Motion

The classes `ui-modal` and `ui-sheet` of `ui/motion.css`. Chromium keeps a closed dialog on top while it
leaves; for the others the dialog stays open with `data-closing` until its transition ended. Opened again
half way it turns round.

## Gotchas

- The second half of a double click and the repeats of a held Enter do nothing, neither in the modal nor
  on the page after it closed.
- A press on the ground counts when it began and ended there: selecting text in a field and letting go
  outside closes nothing.
- A modal that stands inside another closes with it.
- `v-if` on the `<dialog>`, a record that was deleted: it counts as closed, and the model says so. `inline` is settled once, not
  switched while it is mounted.
- Chrome lets a page refuse one Escape and closes the dialog at the next one if nothing was pressed in between. With `mayClose` it then stands open again before anybody sees it closed, and asks.
- A button of a `<form method="dialog">` closes like the X: not while `busy`, and `mayClose` is asked.
- `--ui-keyboard` on the open dialog is how much of the screen the keyboard of a phone covers: a panel at the
  bottom adds it to its distance and takes it off its height. Measured with a stubbed viewport only, not on a phone.
- A modal under another one has `data-under`, with the `data-side` of the upper one as its value. Only the top one has a ground.
- The page does not scroll meanwhile. Where scrollbars take room their place stays free.
- In the open state write `translate: none`, never `translate: 0 0`: the latter makes the dialog the frame
  of every `position: fixed` element inside it.
- The two flags of a delete go together: `busy` on the dialog, `loading` on its button.
