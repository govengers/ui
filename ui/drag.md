---
name: drag
tier: primitive
group: Modules
line: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into a place the piece defines
intent: [drag and drop, reorder, sortable list, move rows, drop on folder, long press, grab handle, auto scroll, keyboard reorder, drag selection]
uses: [changed]
livewire: false
status: ready
laws: [jakobs-law, fittss-law, doherty-threshold]
---

# drag

The lifting behind everything that is moved by hand. `useDrag()` decides when a press becomes a drag, shows
what is in the hand with its number, scrolls at the edges, moves with the arrow keys, keeps the focus and tells
a screen reader each step. The piece says what a place is: an index, a column and an index, a folder, a day. A
single file, `ui/drag.ts`.

## When to use it

- An order people make themselves: stops of a tour, columns, saved views.
- Rows that go into something else: papers into folders, orders onto a day.
- A new piece in which things are moved.

## Use something else when

- Cards in columns that stand for a state: [Board](blocks/Board/Board.md) has it already.
- Files from the computer: [FileUpload](blocks/FileUpload/FileUpload.md).
- Only some orders make sense: a [Select](Select/Select.md) with those.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `drag.ts`, `DragOptions` and `inOrder` | to use it | the types; `inOrder` is an example of places |
| `drag.demo.vue` | to use it | the markup of a list that makes room, and of folders |

Do not load:

| Skip | Why |
|------|-----|
| `drag.test.ts` | tests are not copied and not needed to use it |

## useDrag

| Option | What |
|--------|------|
| `from(id, ids)` | the place something has now, counted without everything that is lifted; undefined: it cannot be lifted, or is gone |
| `at(x, y, lift, elementOf)` | the place under the pointer, or undefined |
| `step(key, lift, shift)` | the place an arrow, Home, End or Page key leads to; with Shift it may mean something else, the end of a bar instead of the bar |
| `drop({ ids, spot, mod })` | puts it there. `false` at once: it stands there already. A rejected promise, or one of `false`: it could not be moved |
| `name(ids)`, `where(spot, ids)` | "Wall paint", "3 stops"; "position 2 of 6" |
| `along(id)` | the whole selection when a selected one is lifted |
| `ghost` | `copy` (default) hangs a copy at the pointer, `label` only the name, `none` nothing: the thing itself moves |

For a plain list `...inOrder(() => ids)` gives `from`, `at` and `step`; a place is an index then.

| Answer | What |
|--------|------|
| `item(id)` | for the element of a thing: `v-bind`. `item(id, { keys: true })` when it has the focus itself and no grip: Space lifts, Enter stays its own. The element may be a `<button>`, and a handle inside one may be a thing of its own (Lanes: a bar and its two ends) |
| `grip(id)` | for its handle, a `<button type="button">` with an icon; brings its name along |
| `Words` | a component, once beside the things: the live region and the help for the keys |
| `lift` | what is in the hand, or null: `ids`, `by` (`pointer`, `keyboard`), `spot`, `moved`, `mod` (Ctrl or Cmd is held), `size` |
| `move(id, spot)` | the same without a drag: for "Move up" in a menu |
| `stop()` | forgets everything without a word: another account |

```vue
<script setup lang="ts">
const drag = useDrag({
  ...inOrder(() => stops.value.map((stop) => stop.id)),
  drop: ({ ids: [id], spot }) => moveStop(id, spot),
  name: ([id]) => stopOf(id).name,
  where: (spot) => t('ui.dragPosition', { n: spot + 1, total: stops.value.length }),
})
const shown = computed(() => withGap(stops.value, drag.lift.value, drag.lift.value?.spot, lifted.value))
</script>
<template>
  <li v-for="..." v-bind="drag.item(stop.id)"><button type="button" v-bind="drag.grip(stop.id)"><Icon name="grip-vertical" /></button></li>
  <drag.Words />
</template>
```

`withGap(items, lift, index, lifted)` is the list as it is to be drawn: a gap at the place, the originals hidden.
`indexAmong(elements, at, axis?)` is the index a point falls to, counted where the elements rest, not where they slide.

## By hand

- Mouse and pen: 4 px anywhere on the thing, except on its buttons and fields. A link in it is not followed.
- Finger: on the grip at once, on the thing after resting 400 ms; moving earlier scrolls.
- Within 48 px of an edge whatever lies there scrolls, also while the pointer rests; the scrollers of the
  lifted thing go on up to 48 px past their edge. A box with sticky columns says how much of it they cover
  with `scroll-padding`: the 48 px begin beside them.
- Escape, or a drop over nothing, puts it back.
- The focus stays with a thing that had it when it was pressed, also where it lands; one that had none gets none.

## Keys

- On the grip: Space or Enter lifts, the arrows move, Space or Enter puts it down, Escape puts it back. So does
  leaving the grip.

## Motion

The copy follows the pointer without delay and flies into its place when it is let go (`--ui-ease-spring`). Give the
list `<TransitionGroup name="ui-list">` and the others make room. Without motion everything stands at its place.

## Gotchas

- Change the page in `drop` itself, before the server answered: the copy flies to where the thing stands then.
- While a pointer drags, never move or remove the lifted element: a finger's events end with the element they began
  on. `withGap` hides it (`[data-lifted="pointer"] { display: none }`) and draws a gap.
- Give the things `user-select: none`: a finger that rests would select a word on iOS.
- Use `label` where the thing goes into something else: a copy would fly back to its row.
- A copy keeps its look because it hangs in the same parent. Table rows get a label by themselves.
- Everything that can be dragged also needs a way without dragging (WCAG 2.5.7): `move` in a menu.
- The failure is said, not shown: a rejected `drop` needs a toast; [undo](undo.md)'s `change` brings one.
