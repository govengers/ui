---
name: beyond
tier: primitive
group: Modules
line: Whether an element has left the screen at the top or is still below it
intent: [scroll position, stuck, sticky state, intersection observer, scrolled past, title out of view, shadow while stuck]
uses: []
livewire: false
status: ready
laws: []
---

# beyond

Tells a piece that something of it is past the edge of the screen: `PageHeader` shows its bar once the
title is gone, `ActionBar` lifts itself while the end of the form is still below. A single file,
`ui/beyond.ts`.

## When to use it

- Something sticky that looks different while it lies over the page.

## Use something else when

- The title of a page that stays: [PageHeader](PageHeader/PageHeader.md) does it.
- Save and Cancel that stay: [ActionBar](ActionBar/ActionBar.md).
- Loading more at the end of a list: [Pagination](Pagination/Pagination.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `beyond.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `beyond.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `useBeyond(element, side, edge, part?)` | a ref: true while the element is past the `'top'` or the `'bottom'`; `edge()` answers where that edge lies, in pixels and as the `top` or `bottom` of something sticky says it; with `part` already when a part of it is |
| `useSight(element, what?, covered?)` | a ref: true while the element stands on the screen; for "has it been seen", where neither side is an edge. `what()` names what is seen with it, the last entry of a list: with another one nothing is in sight until the browser has looked again. `covered()` answers how many pixels at the top and at the bottom of the screen lie under a bar, `[48, 56]` |
| `scroller(element)` | the box it scrolls in, null for the page |

```vue
<script setup lang="ts">
const title = ref<HTMLElement | null>(null)
const gone = useBeyond(title, 'top', () => 56)
</script>
```

## Gotchas

- A sticky element never leaves. Watch something that stays where it is, or the element with `part` and an
  edge one pixel further in than where it sticks.
- In a frame it is measured by the page in the frame, not by the window around it.
- `edge` is read again when a ref in it changes and when the box changes its size, not when a token does.
