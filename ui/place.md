---
name: place
tier: primitive
group: Modules
line: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor
intent: [anchored panel, positioning, flip, context menu position, submenu position, keep on screen, floating, transform origin]
uses: []
livewire: false
status: ready
laws: [law-of-proximity]
---

# place

Where an anchored panel goes: below its anchor, above when only that fits, else on the roomier side, or over
the anchor where neither is enough; never nearer than 8 px to the edge of the screen. It keeps the height in, the
width is the panel's own: give it a `max-inline-size` of `calc(100% - 16px)` or less. `place()` does it once,
`follow()` keeps it there through scrolling, resizing and live updates, on the side it once took. A single file, `ui/place.ts`; `Popover`, `Tooltip` and
`Combobox` are built on it.

## When to use it

- A new piece with a panel of its own: a submenu, a list at the caret, a menu at the pointer.

## Use something else when

- Content beside a button: [Popover](Popover/Popover.md) is finished, with closing and focus.
- A list of actions: [Menu](Menu/Menu.md).
- One plain sentence: [Tooltip](Tooltip/Tooltip.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `place.ts` | to use it: skim; to change it: read | the placement |
| `ui/motion.css`, `.ui-panel` | for a panel that grows out of its anchor | the class reads what `place` writes |

Do not load:

| Skip | Why |
|------|-----|
| `place.demo.vue`, `place.test.ts` | demo and tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `follow(anchor, panel, options, lost)` | places the panel now and before every frame; the answer ends it. `anchor` and `options` are functions, asked every time. `lost` runs when the anchor left the page or was scrolled out of sight for 300 ms: close the panel |
| `place(anchor, panel, options?)` | places it once |
| `boxed(element)` | the element, or the first one with a box inside a `display: contents` wrapper |

`anchor` is an element, or a `Box` `{ left, top, width, height, within? }` in screen px for a place without one.
`within` is the element that place is in: when it scrolls out of sight or leaves the page, the panel does, too.

| Option | Default | What |
|--------|---------|------|
| `placement` | `auto` | `auto` below or above; `bottom`, `top` are kept while the panel fits there or has 16rem to scroll in, else as `auto`; `end`, `start` beside the anchor, on the other side when only that has room, as `auto` when neither has |
| `align` | `start` | `start`, `center`, `end`: what lines up with the anchor. In a right-to-left page `start` is the right edge |
| `gap` | `4` | px between anchor and panel |
| `matchWidth` | `false` | the panel is at least as wide as the anchor, as far as the screen goes |
| `height` | the panel's | chooses the side by this height, for a panel that will grow when its content arrives |
| `cover` | `false` | `auto`: where it does not fit and both sides have less than 16rem (a phone on its side, its keyboard up, large text) it lies over its anchor and may be as high as the screen, until the screen changes. Not for a list under a field somebody types in |
| `whole` | `false` | `auto`: it is read as a whole, as a calendar is. Where it fits on neither side it lies over its anchor instead of being scrolled; [Popover](Popover/Popover.md) first scrolls the page until it fits |

```ts
panel.showPopover()
const leave = follow(() => trigger.value, panel, () => ({ align: 'end' }), () => panel.hidePopover())
// on close and in onBeforeUnmount: leave()
```

A menu at the pointer:
`follow(() => ({ left: x, top: y, width: 0, height: 0, within: row }), panel, () => ({ gap: 0 }), close)`.

## Motion

`place` writes `data-placement`, `data-align` and `--ui-origin-x`, `--ui-origin-y`: the point of the
panel nearest its anchor. With the class `ui-panel` the panel grows from that point, also when the
edge of the screen pushed it aside.

## Gotchas

- `follow` chooses the side when the panel opens. It stays there while the content gets shorter or longer, so nothing
  jumps from under a finger; it changes when the panel no longer fits there and has less than 16rem, or less than before.
- Over its anchor it keeps its height while a text in one of its fields leaves fewer rows, or that field would move
  down with every letter.
- A popover that closes is no longer moved: it fades where it stood, though what was pressed in it pushes its anchor aside.
- The panel is `position: fixed` with `inset: auto` and `margin: 0`, best in the top layer (`popover`):
  a transformed or `contain`ed ancestor would move it otherwise.
- `top`, `left`, `max-height`, `min-height`, `min-width` (with `matchWidth`) and `visibility` of the panel belong to
  the script. Let the content scroll: the panel needs `overflow: auto`.
- It measures `offsetWidth` and `offsetHeight`, so a panel that is scaled while it opens lands right.
- While somebody writes in a field of the panel, it stays, wherever its anchor goes: in the end at the edge of the
  screen, and until the focus leaves the panel.
- The room below ends at an on-screen keyboard (the visual viewport), except while the page is zoomed.
