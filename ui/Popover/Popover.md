---
name: Popover
tier: primitive
group: Overlays
line: Panel anchored to its trigger, the base of menus and pickers
intent: [dropdown panel, flyout, filter panel, popover, anchored panel, popup, picker panel, custom dropdown]
uses: [place]
livewire: false
status: ready
laws: [law-of-uniform-connectedness]
---

# Popover

A panel anchored to its trigger on the native `popover` attribute: a click outside or Escape
closes it and focus returns to the trigger. It opens below the trigger, above when only that
fits, else on the roomier side with a scrolling panel, and follows the trigger while open. The
base of `Menu` and of every block with custom dropdown content (filters, pickers).

## When to use it

- Content of your own beside its trigger: a small form, a filter, an explanation with a link.
- Placement, closing and focus are done; the content brings its padding.

## Use something else when

- A list of actions: [Menu](../Menu/Menu.md).
- One plain sentence: [Tooltip](../Tooltip/Tooltip.md).
- A value out of a list: [Select](../Select/Select.md) or [Combobox](../Combobox/Combobox.md).
- An answer is needed before going on: [Dialog](../Dialog/Dialog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Popover.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/place.ts` | only when changing where the panel goes | copy it too: the placement, shared with Tooltip and Combobox |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Popover.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state, `v-model`; works without it too |
| `placement` | `auto \| bottom \| top` | `auto` | `bottom` and `top` never flip; the panel scrolls when it does not fit |
| `align` | `start \| end` | `start` | which edge of the panel lines up with the trigger |
| `matchWidth` | `boolean` | `false` | the panel is at least as wide as the trigger |
| `role` | `dialog \| menu \| listbox` | `dialog` | the panel's role; also the trigger's `aria-haspopup` |
| `label` | `string` | none | the panel's `aria-label` |
| `autofocus` | `boolean` | `false` | focus the first focusable element in the panel on open |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `trigger` | `{ open, toggle, close, expanded }` | one element, the anchor: `<Button v-bind="expanded" @click="toggle">` |
| default | `{ close }` | the panel content; it brings its own padding |

`expanded` is the attribute set for the trigger: `aria-expanded`, `aria-haspopup` (the role) and
`aria-controls` (the panel id). Spread it with `v-bind`; do not bind it to `aria-expanded`.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `boolean` | every open and close, however it happened |
| `open` | none | after it opened |
| `close` | none | after it closed (click outside, Escape, `close()`, `v-model`) |

## Exposes

`open()`, `close()`, `toggle()`, and `panel` (the panel element).

## Agent

The trigger's accessible name names the popover; set `label` too, so the panel is found by role
and name. Buttons inside that mutate data carry their own `data-action` (D23).

## Gotchas

- The trigger slot must render one element: its box is the anchor. The wrapper is
  `display: contents`, so a full-width trigger stays full width; a `display: contents` element in
  the slot (a `Tooltip` around the trigger) is looked through to its first element.
- `top`, `left`, `max-height`, `min-width` (with `matchWidth`) and `data-placement` on the panel
  belong to the script; style the content, not the panel's position.
- The placement is `ui/place.ts` (its card: `ui/place.md`): copy it with `Popover.vue`. The panel keeps
  8 px to every edge of the screen, and `align="start"` is the right edge in a right-to-left page.
- A trigger that is scrolled out of its box or removed takes the panel along (it closes after 300 ms),
  unless somebody types in it.
- The vertical room is the visual viewport's while the page is not zoomed, so a panel ends above an
  on-screen keyboard that lies over the page. Measured with a stubbed viewport only, not on a phone.
- Opening one popover closes any other open one that is not its ancestor (native `popover="auto"`).
  Nest a popover inside another's content to keep both open.
- Focus returns to the trigger on Escape and `close()` because the browser remembers what was
  focused at open; Safari does not focus a button on click, so there it returns only for keyboard
  users.
- Inside a modal `Dialog` or `Sheet`, put the popover in the dialog's content, never next to it:
  anything outside the open dialog is inert.
