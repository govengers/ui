---
name: fit
tier: primitive
group: Modules
line: How many things of a row have room, measured, so the rest can stand behind a More
intent: [overflow, overflow menu, priority plus, more button, responsive toolbar, fold actions, truncate row, what fits]
uses: []
livewire: false
status: ready
laws: [hicks-law]
---

# fit

Counts how many things of a row fit beside each other. What does not fit goes behind a "More" that the
piece itself draws. `AppShell` folds the areas of its top bar with it, `PageHeader` its actions,
`Breadcrumb` the middle of a path. A single file, `ui/fit.ts`.

## When to use it

- A row of links or actions whose number, language or room changes, and none of them may be cut or wrap.

## Use something else when

- The actions of a page: [PageHeader](PageHeader/PageHeader.md) folds them already.
- The areas of the application: [AppShell](AppShell/AppShell.md).
- A filter bar that is a sheet on phones: [Table](Table/Table.md) and its toolbar.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `fit.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `fit.demo.vue`, `fit.test.ts` | demo and tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `useFit(box, measure)` | a ref of the number that fits, measured again when the box or a thing in it changes its size; `Infinity` before the first measure |
| `howManyFit({ widths, room, gap, more })` | the sum alone: all of them without the More, else as many as fit beside it |
| `widthOf(element)` | the width it takes, also while it is hidden, in the pixels of the layout: a picture drawn smaller counts like the page |
| `roomTaken` | an injection key, `() => number`: what is going to be taken of the width later, in px. [DetailDrawer](blocks/DetailDrawer/DetailDrawer.md) provides it for its list, [FilterBar](FilterBar/FilterBar.md) counts without it |
| `useCut(text, lines?)` | whether a text of one line is cut, so that a `Tooltip` says the whole of it; with `lines` one that may take several (`line-clamp`); measured again for another width and after every render |

```vue
<script setup lang="ts">
const row = ref<HTMLElement | null>(null)
const count = useFit(row, box => ({
  widths: [...box.querySelectorAll('[data-fit="filter"]')].map(widthOf),
  room: box.clientWidth,
  gap: parseFloat(getComputedStyle(box).columnGap) || 0,
  more: widthOf(box.querySelector('[data-fit="more"]')!),
}))
</script>
```

## Gotchas

- What does not fit keeps `data-fit` and hides with `position: absolute; width: max-content; visibility: hidden`: its
  width stays known, and it is out of the reach of keyboard and screen reader. `display: none` has no width. Without
  `width` WebKit squeezes a Button into what the box has left: it seems to fit, is shown, does not fit, and so on for ever.
- The box must not grow with its content, or it never lacks room: `flex: 1; min-width: 0`, and
  `position: relative` for the hidden ones.
- The order is the priority: the last one goes first.
