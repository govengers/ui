---
name: zoom
tier: primitive
group: Modules
line: How large a picture or a page stands in a box: fit, steps, pinch, wheel, pull
intent: [zoom, zoom in, zoom out, pinch to zoom, fit to width, pan, drag to pan, magnify, double tap, image zoom, floor plan]
uses: []
livewire: false
status: ready
laws: [jakobs-law, doherty-threshold]
---

# zoom

What makes something larger in a box that scrolls. It fits until somebody wants it larger; buttons, a pinch and the
wheel with Ctrl or Cmd go through the same scale, and the place under the pointer stays there. The size is a real width
and no transform: text stays sharp and can be marked, and the box scrolls by itself. A single file, `ui/zoom.ts`.

## When to use it

- A plan, a map of a hall, a large picture inside a page.
- A new piece in which something is looked at closely.

## Use something else when

- The pages of a document: [PageViewer](blocks/PageViewer/PageViewer.md) has it already.
- Pictures large over the page, one after the other: [Lightbox](blocks/Lightbox/Lightbox.md) has it, too.
- Time on an axis, days that get wider: [Lanes](blocks/Lanes/Lanes.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `zoom.ts`, `ZoomOptions` and `Zoom` | to use it | the types |
| `zoom.demo.vue` | to use it | the markup and the few rules of CSS the box needs |

Do not load:

| Skip | Why |
|------|-----|
| `zoom.test.ts` | tests are not copied and not needed to use it |

```ts
import { ref } from 'vue'
import { useZoom, type Scale } from '@/ui/zoom'

const box = ref<HTMLElement | null>(null)
const chosen = ref<Scale>('auto') // or a defineModel
const zoom = useZoom(box, { chosen, size: () => ({ width: 1200, height: 800 }), auto: 'whole' })
```

The box takes `ref="box"` and `v-on="zoom.on"`; what gets larger in it carries `data-zoomed` and the width
`zoom.width.value`. Several may: the pages of a document.

## useZoom

| Option | What |
|--------|------|
| `chosen` | a ref with what was asked for: `auto`, `width`, `whole` or a scale, 1 is 100% |
| `size()` | its size at 100% in CSS pixels; undefined while it is not known |
| `auto` | what `auto` fits: `width` (default) for what is read, `whole` for what is seen. It never goes past 100% |
| `steps` | where the buttons stop; 25% to 400% without it |
| `pull(target)` | true where a mouse takes hold and pulls it along. Not where text can be marked |

| Answer | What |
|--------|------|
| `scale`, `width`, `height` | what it has now |
| `beyond` | it is larger than the box |
| `larger`, `smaller` | the next step from here for the two Buttons, undefined at the end |
| `to(scale, at?)` | goes there; `at`, a place on the screen, stays where it is, the middle of the box without it |
| `closer(at)` | to 100%, or 200% where it has that already, and back to the fit |
| `on` | the listeners of the box |

`fitted()` and `nextStep()` are the arithmetic alone.

## Keys

None of its own: which part of a page listens is the piece's business. The usual ones are `+`, `-` and `0`, through
[shortcuts](shortcuts.md).

## Gotchas

- The box needs `overflow: auto`, `touch-action: pan-x pan-y` (else the browser zooms the whole page) and
  `overscroll-behavior: contain`. Center with `safe center`, or the start of something wide cannot be reached.
- Its padding is taken off before anything is fitted, and so is its `scroll-padding`, but that only for the fit: room for
  buttons at the sides, which something larger may take. Never let the padding hang on `beyond`: it changes what is beyond,
  and the picture jumps to and fro on every frame.
- A box whose height follows its content needs
  `scrollbar-gutter: stable`, or the scrollbar and the fit chase each other.
- A pinch goes up to 600%, further than the steps.
- `on.pointerdown` sets `data-pulling` on the box while a mouse pulls, for the cursor. The click that follows a pull goes
  nowhere: letting go is no press on what lies under it.
