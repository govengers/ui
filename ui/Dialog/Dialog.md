---
name: Dialog
tier: primitive
group: Overlays
line: Modal window for a decision or a short form
intent: [confirm, popup, alert dialog, dialog, modal, confirmation, delete confirm, form dialog]
uses: [Button, Icon]
livewire: false
status: ready
laws: [fittss-law, flow, jakobs-law, law-of-common-region, occams-razor, serial-position-effect]
---

# Dialog

A modal dialog on the native `<dialog>` with `showModal()`: the platform traps focus, closes on
Escape and returns focus to the opener. Title, optional description, a body and a right-aligned
actions footer; on phones it sits at the bottom, full width, and the footer stays visible. It
fades in and out like `Sheet` (D94), out faster than in (D120): the panel fades and rises a little,
the backdrop fades; an `inline` dialog does not move.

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
| the cards of `Button`, `Icon` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Dialog.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state; Escape, the X and a backdrop click set it back to `false` |
| `title` | `string` | required | an `h2`, the dialog's accessible name (`aria-labelledby`) |
| `description` | `string` | none | a line under the title, `aria-describedby` |
| `size` | `sm \| md \| lg` | `md` | max width 24rem, 32rem, 48rem |
| `variant` | `default \| danger` | `default` | `danger` puts a red warning icon before the title; only for destructive confirms |
| `persistent` | `boolean` | `false` | removes the X and ignores Escape and backdrop clicks: the actions are the only way out |
| `inline` | `boolean` | `false` | open in the page flow without `showModal()`, no backdrop; docs and previews only |

## Slots

| Slot | Content |
|------|---------|
| default | the body; scrolls when it is taller than the viewport |
| `actions` | the footer buttons, right-aligned: secondary first, the primary (or `danger`) last |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `false` | the dialog closed itself (Escape, X, backdrop) |
| `close` | none | every close, including `v-model` set to `false` |

## Agent

The confirming button carries the `data-action` of the call it triggers (D23), e.g.
`<Button variant="danger" data-action="deleteCustomer">`. The opening button carries none: opening a
dialog mutates nothing. The dialog's name is its title, so the driver finds it by role `dialog`
and that name.

## Gotchas

- Close the dialog after the call succeeded, not before: keep it open with the button `loading`
  and show the error inside it.
- First focus goes to the first focusable element, which is the X. For a form, put `autofocus` on
  the first field; a destructive confirm should keep the default so Enter does not delete.
- A toast fired while the dialog is open sits behind it and is inert. Close first, then toast.
- A delete the user can undo needs no confirm: a Toast with Undo
  (`patterns/building-a-list-page.md`).
- Motion: in over `--ui-duration`, out over `--ui-duration-fast`; reduced motion skips both, panel and
  backdrop, through `base.css` (take its `::backdrop` rule along with a copy of Dialog). Without `@starting-style` the dialog appears at once
  as before. The exit runs only where `@supports (overlay: auto)` holds; elsewhere the dialog
  disappears at once.
- Keep what it shows until the next open, do not reset at close: the panel stays visible for
  `--ui-duration-fast` after it closed. Keep the title, description and body of the last open until
  the dialog opens again, and drive `v-model` from its own boolean, not from clearing the item the
  text reads (`:model-value="item !== null"` then `item = null` shows "Delete 0 customers?" while
  it fades). A value that must not outlive the dialog, such as a secret, is still cleared at
  close; only the view around it is kept.
- `persistent` relies on `closedby="none"` where supported; elsewhere a second Escape without
  an interaction in between can still close the dialog (the browser's anti-trap rule), and
  `update:modelValue` reports it.
