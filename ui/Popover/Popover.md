---
name: Popover
tier: primitive
group: Overlays
line: Panel anchored to its trigger, the base of menus and pickers
intent: [dropdown panel, flyout, filter panel, popover, anchored panel, popup, picker panel, custom dropdown, inline form]
uses: [place, focus]
livewire: false
status: ready
laws: [law-of-uniform-connectedness]
---

# Popover

A panel anchored to its trigger, on the native `popover` attribute: a press outside or Escape closes it and
the focus returns to the trigger. It stands below the trigger, above when only that fits, else on the roomier
side with content that scrolls, or over the trigger where neither side has room; the menu of a table row stands under the whole row. It follows the trigger while it is open. `Menu` and every block with a
custom dropdown (filters, pickers) are built on it.

## When to use it

- Content of your own beside its trigger: a small form, a filter, an explanation with a link.
- Something is changed where it stands, and the page around it has to stay in sight.

## Use something else when

- A list of actions: [Menu](../Menu/Menu.md).
- One plain sentence: [Tooltip](../Tooltip/Tooltip.md).
- Who or what a name in the text is, by hover, focus and tap: [HoverCard](../HoverCard/HoverCard.md).
- A value out of a list: [Select](../Select/Select.md) or [Combobox](../Combobox/Combobox.md).
- An answer is needed before going on: [Dialog](../Dialog/Dialog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Popover.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/place.ts`, `ui/focus.ts` | only when changing where the panel or the focus goes | copy them too |
| `ui/motion.css`, `.ui-panel`; `ui/base.css`, `.ui-fade-end` | only when changing how it comes or fades | shared by every panel |

Do not load:

| Skip | Why |
|------|-----|
| `Popover.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<Popover v-model="open" title="Move the delivery">
  <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle">Move</Button></template>
  <form id="move-delivery" v-bind="form"><Field label="Day"><DateField v-model="day" name="day" /></Field></form>
  <template #actions="{ close }">
    <Button variant="ghost" @click="close">Cancel</Button>
    <Button type="submit" form="move-delivery" variant="primary" data-action="moveDelivery" :loading="busy">Move delivery</Button>
  </template>
</Popover>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `boolean` | `false` | open state, `v-model`; works without it too |
| `title` | `string` | none | the heading of the panel, and its name. With it, or with `actions`, the content is padded |
| `label` | `string` | none | the name of a panel without a heading |
| `placement` | `auto \| bottom \| top \| end \| start` | `auto` | `bottom` and `top` are kept while the panel fits there or has 16rem to scroll in; `end` and `start` put it beside the trigger, on the other side where only that has room, and as `auto` where neither has |
| `align` | `start \| center \| end` | `start` | what of the panel lines up with the trigger |
| `matchWidth` | `boolean` | `false` | the panel is at least as wide as the trigger |
| `whole` | `boolean` | `false` | read as a whole, as a calendar is: where it fits neither above nor below, the page scrolls until it does (`scroll-margin` on the trigger is respected), and only on a low screen it lies over the trigger, instead of being scrolled itself |
| `role` | `dialog \| menu \| listbox` | `dialog` | the panel's role, and the trigger's `aria-haspopup`. The other two only for a piece that brings their arrow keys |
| `at` | `{ x, y }` | none | a point in the trigger, in px from its top left corner, to open at instead of at its edge: the pointer of a context menu. It moves with the trigger |
| `autofocus` | `boolean` | `true` | the focus goes into the panel when it opens; `false` for a panel under a field somebody goes on typing in |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `trigger` | `{ open, toggle, close, expanded }` | one element, the anchor: `<Button v-bind="expanded" @click="toggle">` |
| default | `{ close }` | the content; without `title` and `actions` it brings its own padding |
| `actions` | `{ close }` | Buttons at the foot, the main one last. They stay in sight while the content scrolls, under a line as long as there is more of it |

`expanded` is the attribute set for the trigger: `aria-expanded`, `aria-haspopup` (the role) and
`aria-controls` (the panel id). Spread it with `v-bind`; do not bind it to `aria-expanded`.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `boolean` | every open and close, however it happened |
| `open` | none | after it opened |
| `close` | none | after it closed (press outside, Escape, `close()`, `v-model`) |

## Exposes

`open()`, `close()`, `toggle()`, and `panel` (the panel element).

## Keys

| Key | What |
|-----|------|
| Enter, Space | on the trigger: opens it, with the focus on the first control in it |
| Escape | closes it, back to the trigger |
| Tab | goes through the panel; after its last control it closes and Tab goes on behind the trigger |

## Motion

It grows out of its trigger in 200 ms and leaves in 120 (`.ui-panel`), and can be used from the first
moment. Turned round half way it goes on from where it is. Reduced motion fades.

## Agent

The trigger's accessible name names the popover; give the panel a `title` or a `label` too, so that it is
found by role and name. Buttons inside that change data carry their own `data-action` (D23).

## Gotchas

- The trigger slot must render one element: its box is the anchor. The wrapper is
  `display: contents`, so a full-width trigger stays full width; a `display: contents` element in
  the slot (a `Tooltip` around the trigger) is looked through to its first element.
- The first focus goes to the element with `autofocus`, on a phone too, so set it only where the keyboard may come up at
  once; else to the first control. On a touch screen a text field does not get it unasked, or its keyboard would cover
  what just opened; the panel itself has it then, or its middle where that scrolls, so that the arrow keys go through a
  long text. A key that is still held presses nothing in the panel. Content that is
  built only while it is open (`v-if="open"`) gets it a moment later, unless it has gone elsewhere by then.
- A submit button in `actions` stands outside the form: give it `form="<id of the form>"`.
- Content higher than the room scrolls between title and actions and fades where it goes on, at its head only under
  the Popover's own `title`: a head of yours may be `sticky`.
  A long list sets a limit: `--ui-popover-h: 24rem` on the Popover, by a class or a style.
- `top`, `left`, `max-height`, `min-width` (with `matchWidth`) and `data-placement` on the panel
  belong to `ui/place.ts`; style the content, not the panel's position. It keeps 8 px to every edge of the
  screen, and `align="start"` is the right edge in a right-to-left page.
- On a phone it stays at its trigger, also with a form in it. With the keyboard up, on its side or with large text it
  goes over the trigger, and all of it scrolls if even that is not enough. Something long that wants the whole
  width there is a [Sheet](../Sheet/Sheet.md) from the bottom, chosen by the page as `RangePicker` does.
- A trigger that is scrolled out of its box or removed takes the panel along (it closes after 300 ms),
  unless somebody writes in it: then it stays at the edge of the screen until the focus leaves it, so that its
  button can still be reached.
- If the action removes the row the trigger stands in, call `close()` first: the focus then goes to the same
  control of the next row.
- The vertical room is the visual viewport's while the page is not zoomed, so a panel ends above an
  on-screen keyboard that lies over the page. Measured with a stubbed viewport only, not on a phone.
- Opening one popover closes any other open one that is not its ancestor (native `popover="auto"`).
  Nest a popover inside another's content to keep both open.
- Inside a modal `Dialog` or `Sheet`, put the popover in the dialog's content, never next to it:
  anything outside the open dialog is inert.
