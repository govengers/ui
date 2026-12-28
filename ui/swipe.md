---
name: swipe
tier: primitive
group: Modules
line: Something a finger pushes away, a sheet down, a toast to the side, or lets go so that it comes back
intent: [swipe to dismiss, pull down, swipe away, drag to close, bottom sheet handle, flick, touch gesture]
uses: []
livewire: false
status: ready
laws: [jakobs-law, fittss-law, doherty-threshold]
---

# swipe

The element goes along with the finger. Let go far or fast enough it leaves from where it is, else it comes back. A
single file, `ui/swipe.ts`; `Sheet`, `Toast` and `SwipeRow` use it.

## When to use it

- A new piece that lies over the page and that a phone's owner expects to push away.

## Use something else when

- A panel from the bottom: [Sheet](Sheet/Sheet.md) has it already.
- A row of a list that is done with, or kept for later: [SwipeRow](SwipeRow/SwipeRow.md) has it already.
- Something that is moved to another place: [drag](drag.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `swipe.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `swipe.test.ts` | tests are not copied and not needed to use it |

## swipe

`swipe(event, element, ways, away, pulled?, least?)`, called on `pointerdown`:

| Argument | What |
|----------|------|
| `event` | the `pointerdown`; a mouse counts, too, so leave out what it should not start |
| `element` | what goes along; the pressed part can be a smaller one, its head |
| `ways` | `['left', 'right']`: where it can go. Every other direction is left to the page: it scrolls |
| `away(way)` | it was pushed out: close it |
| `pulled(way, far)` | optional: on every change of the way or of whether letting go now would push it out; at the end `undefined`, before `away`. With it speed does not count: a flick does nothing that was not said before |
| `least(way)` | optional: so many px it has to go at least, where 30 percent of its size are not enough to read what it does |

```vue
<li @pointerdown="$event.pointerType !== 'mouse' && swipe($event, $event.currentTarget as HTMLElement, ['left', 'right'], () => dismiss(id))">
```

## Motion

While a finger holds it the element has `data-swiping`, its own `translate`, no transition, and `--ui-swiped`: how much of it is
gone, from 0 to 1, for something that fades with it (`.ui-sheet` lets the page behind it come back). All of it goes in the moment
`away` is called, so the element's own transition carries on from where the finger was: `.ui-sheet` slides out, or
back.

## Gotchas

- Never the only way: what leaves with a swipe leaves with a button, too (WCAG 2.5.7).
- The part that is pressed sets `touch-action`: `none` for down, `pan-y pinch-zoom` for sideways, so that two fingers
  still enlarge the page. Without it the browser takes the finger for scrolling. Where the same part also scrolls, the
  first `touchmove` has to be prevented: `ui/Dialog/pull.ts` does it.
- A second finger ends it: that is a pinch, and lifting one of them pushes nothing away.
- It leaves past 30 percent of its size or above 0.5 px per ms.
- Tried with the touch of Chromium only, not in Safari and not on a phone.
