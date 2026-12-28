---
name: Sheet
tier: primitive
group: Overlays
line: Panel from the side, on phones from the bottom
intent: [drawer, side panel, slide-over, bottom sheet, sheet, detail panel, edit panel, filter panel]
uses: [Button, Icon, modal]
livewire: false
status: ready
laws: []
---

# Sheet

A panel that slides in from the right (or left) edge on desktop and up from the bottom on phones.
The native `<dialog>` with `showModal()`, like `Dialog`: focus trap, Escape and focus return come
from the platform. Use it for content too long for a dialog: an edit form, a detail view, filters.

## When to use it

- Content too long for a dialog that belongs to the page behind it: an edit form, details, filters.

## Use something else when

- A decision or a short form: [Dialog](../Dialog/Dialog.md).
- One record with previous and next: [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).
- A chat beside a page that stays usable: [AgentDock](../blocks/AgentDock/AgentDock.md) in the
  `dock` slot of [AppShell](../AppShell/AppShell.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Sheet.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Button`, `Icon`, `modal` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Sheet.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state; Escape, the X and a press beside it set it back to `false` |
| `title` | `string` | required | the heading and the accessible name; stays the name when the `header` slot replaces the heading |
| `side` | `right \| left` | `right` | desktop only; phones (up to 48rem) always get a bottom sheet |
| `width` | `string` | `28rem` | any CSS length, desktop only; never wider than the viewport |
| `busy` | `boolean` | `false` | the call behind it runs: Escape, a press beside it and the X do nothing until it is over; set it together with the Button's `loading` |
| `persistent` | `boolean` | `false` | removes the X; Escape and a press beside it do nothing |
| `inline` | `boolean` | `false` | open in the page flow without `showModal()`, no backdrop, no slide; docs and previews only |

## Slots

| Slot | Content |
|------|---------|
| default | the body; scrolls between the header and the footer |
| `header` | replaces the heading (a title with a subtitle or a status chip); the X stays |
| `actions` | the footer buttons, right-aligned, always visible |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `false` | the person closed it (Escape, X, a press beside it) |
| `close` | none | every close, including `v-model` set to `false` |

## Motion

`.ui-sheet` in `ui/motion.css`: it slides in from its edge over `--ui-duration-slow` and out over
`--ui-duration`. Under reduced motion it fades in its place; an `inline` sheet stands still.

## Agent

The saving button in `actions` carries the `data-action` of its call (D23). The sheet is a
`dialog` named by `title`; the driver finds it by role and name.

## Gotchas

- Sheet or Dialog: a decision or a short form is a `Dialog`; anything the user reads or scrolls
  through, or a form longer than about four fields, is a `Sheet`.
- The first focus goes to the first control that is not the X, `autofocus` overrules it (`ui/modal.md`).
- Keep what it shows until the next open, as in `Dialog`: where it slides out it stays visible for
  `--ui-duration` after it closed.
- A toast fired while the sheet is open sits behind it and is inert. Close first, then toast.
- `width` is set as the local custom property `--ui-sheet-w` on the element; override it there,
  not with `width` in a parent's CSS.
