---
name: Dialog
tier: primitive
group: Overlays
line: Modal window for a decision or a short form
intent: [confirm, popup, alert dialog, dialog, modal, confirmation, delete confirm, form dialog]
uses: [Button, Icon, modal]
livewire: false
status: ready
laws: [fittss-law, flow, jakobs-law, law-of-common-region, occams-razor, serial-position-effect]
---

# Dialog

A modal dialog on the native `<dialog>`: title, optional description, a body and a right-aligned
actions footer; on phones it sits at the bottom, full width, and the footer stays visible. How it
opens, stays and leaves is `ui/modal.ts`, the same for `Sheet`.

## When to use it

- Something has to be decided before going on, or a form has up to about four fields.
- `variant="danger"` for what cannot be undone; the button names the act ("Delete 2 customers").

## Use something else when

- Something to read or scroll, or a longer form: [Sheet](../Sheet/Sheet.md).
- An act that can be undone: do it, and offer Undo in a [Toast](../Toast/Toast.md).
- A few choices beside their trigger: [Menu](../Menu/Menu.md) or [Popover](../Popover/Popover.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Dialog.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Button`, `Icon`, `modal` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Dialog.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state; Escape, the X and a press beside it set it back to `false` |
| `title` | `string` | required | an `h2`, the dialog's accessible name (`aria-labelledby`) |
| `description` | `string` | none | a line under the title, `aria-describedby` |
| `size` | `sm \| md \| lg` | `md` | max width 24rem, 32rem, 48rem |
| `variant` | `default \| danger` | `default` | `danger` puts a red warning icon before the title; only for destructive confirms |
| `busy` | `boolean` | `false` | the call behind it runs: Escape, a press beside it and the X do nothing until it is over; set it together with the Button's `loading` |
| `persistent` | `boolean` | `false` | removes the X; Escape and a press beside it do nothing: the actions are the only way out |
| `inline` | `boolean` | `false` | open in the page flow without `showModal()`, no backdrop; docs and previews only |

## Slots

| Slot | Content |
|------|---------|
| default | the body; scrolls when it is taller than the viewport |
| `actions` | the footer buttons, right-aligned: secondary first, the primary (or `danger`) last |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `false` | the person closed it (Escape, X, a press beside it) |
| `close` | none | every close, including `v-model` set to `false` |

## Motion

`.ui-modal` in `ui/motion.css`: it rises a little and fades in, and leaves the same way, faster. Under
reduced motion it only fades. An `inline` dialog stands still.

## Agent

The confirming button carries the `data-action` of the call it triggers (D23), e.g.
`<Button variant="danger" data-action="deleteCustomer">`. The opening button carries none: opening a
dialog mutates nothing. The dialog's name is its title, so the driver finds it by role `dialog`
and that name.

## Gotchas

- Close the dialog after the call succeeded, not before: keep it open with `busy` and the Button's
  `loading`, and show the error inside it.
- The first focus goes to the first control that is not the X: the first field of a form, "Cancel" in a
  question, so Enter does not delete. `autofocus` on another control overrules it.
- A toast fired while the dialog is open sits behind it and is inert. Close first, then toast.
- A delete the user can undo needs no confirm: a Toast with Undo
  (`patterns/building-a-list-page.md`).
- Keep what it shows until the next open, do not reset at close: the panel stays visible for
  `--ui-duration-fast` after it closed. Keep the title, description and body of the last open until
  the dialog opens again, and drive `v-model` from its own boolean, not from clearing the item the
  text reads (`:model-value="item !== null"` then `item = null` shows "Delete 0 customers?" while
  it fades). A value that must not outlive the dialog, such as a secret, is still cleared at
  close; only the view around it is kept.
