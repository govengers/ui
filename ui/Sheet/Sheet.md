---
name: Sheet
tier: primitive
group: Overlays
line: Panel from the side, on phones from the bottom
intent: [drawer, side panel, slide-over, bottom sheet, sheet, detail panel, edit panel, filter panel, pull down to close]
uses: [Dialog, media, modal, submit, swipe]
livewire: false
status: ready
laws: [jakobs-law, law-of-common-region, flow]
---

# Sheet

A panel that slides in from an edge and leaves the page behind it in view: from the right, the left or the bottom, on
a phone always from the bottom, where a finger pulls it down again. Its head, body and foot are those of
`Dialog`: a form, why a call failed, and the question before typed text is lost.

## When to use it

- Something too long for a dialog that belongs to the page behind it: an edit form, details, filters, a history.

## Use something else when

- A decision or a short form: [Dialog](../Dialog/Dialog.md).
- One record with previous and next: [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).
- A chat beside a page that stays usable: [AgentDock](../blocks/AgentDock/AgentDock.md) in the
  `dock` slot of [AppShell](../AppShell/AppShell.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Sheet.vue` | to use it: skim; to change it: read | size and place; the rest is in `ui/Dialog/` |
| `ui/Dialog/Dialog.md`, "A form" | for a sheet with a form | it works the same here |

Do not load:

| Skip | Why |
|------|-----|
| `Sheet.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state |
| `title` | `string` | required | the heading and the accessible name; stays the name when the `header` slot replaces the heading |
| `description` | `string` | none | a line under the title, read out with it |
| `side` | `right \| left \| bottom` | `right` | the edge it comes from. `left` for filters and navigation, `bottom` where the width of the page counts. Phones (up to 48rem): always the bottom |
| `size` | `sm \| md \| lg \| xl` | `md` | 20, 28, 40 or 56rem wide: filters, a form, a record, a document. A phone gives all its width |
| `form` | `Submission['form']` | none | `form` of [`useSubmit`](../submit.md): body and actions stand in one `<form>`, Enter in a field sends it |
| `busy` | `boolean` | `false` | the call runs: nothing closes it, and the body takes no input until the answer is there. Together with the Button's `loading` |
| `error` | `string` | none | why the call failed, above the actions |
| `dirty` | `boolean` | with `form` it finds out | something would be lost: closing asks first. `false`: never asks |
| `persistent` | `boolean` | `false` | no X, no pull; Escape, a press beside it and the browser's Back do nothing |
| `inline` | `boolean` | `false` | open in the page flow, no modal, without the X; docs and previews only |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| default | | the body; it scrolls between head and foot |
| `header` | | in place of the heading; the X stays |
| `actions` | `{ close }` | the Buttons, in view while the body scrolls, the act last. `close` for Cancel: it asks when something would be lost |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `false` | the person closed it |
| `close` | none | it closed, whoever did it; not when the page it stands in goes |

## Motion

`.ui-sheet` in `ui/motion.css`: it slides in from its edge over `--ui-duration-slow` and out over `--ui-duration`. Pulled,
it goes along with the finger, the page behind it comes back as far as the panel is gone, and it leaves from where it was let go. Under
reduced motion it fades in its place.

## Agent

The button that saves carries the `data-action` of its call. The sheet is a `dialog` named by `title`.

## Gotchas

- The first focus goes to the first field; on a touch screen to the sheet itself, because the keyboard would cover it. In a
  text without a control that is longer than the sheet it goes to the text: arrows and Page Down scroll it.
- Where head and foot leave the body less than 12rem and less than 30 percent of the screen (a phone on its side, very large
  text) the whole panel scrolls, its foot too.
- Keep what it shows until it opens again: it is visible for `--ui-duration` after it closed.
- A finger pulls it by its head and, once the body is at its start, by the body. Not from a field, a slider, a toast or something with
  `touch-action: none`: a piece that takes a drag itself sets that.
- A sheet over a sheet stands beside the first in the template, not in its body: a form in a form is none, and the two are
  two components. From the same edge, and no wider, it leaves a strip of the first in view. More than two are too many: go to a page.
- `--ui-sheet-inset` is the look's: with a distance to the edges the sheet is a card with corners of its own.
- Something sticky in the body stops at its edges: it sets `--ui-sticky-top` and `--ui-sticky-bottom` there.
