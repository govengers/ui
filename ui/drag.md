---
name: drag
tier: primitive
group: Modules
line: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into its place
intent: [drag and drop, reorder, sortable list, move rows, drop on folder, long press, grab handle, auto scroll, keyboard reorder, drag selection]
uses: [changed, shortcuts]
livewire: false
status: ready
laws: [jakobs-law, fittss-law, doherty-threshold]
---

# drag

The lifting behind everything that is moved by hand. `useDrag()` decides when a press becomes a drag, shows
what is in the hand, scrolls at the edges, moves with the arrow keys, keeps the focus and tells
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
| `name(ids)`, `where(spot, ids, mod)` | "Wall paint", of several the pressed one first, "Wall paint and 2 more", so that each grip has a name of its own; "position 2 of 6". `mod`: Ctrl or Cmd is held |
| `along(id)` | the whole selection when a selected one is lifted |
| `ghost` | `copy` (default) hangs a copy at the pointer, `label` only the name, `none` nothing: the thing itself moves. Several have their name in any case |
| `target(spot)` | where things go into something else: the element of a place; the keys scroll to it |

For a plain list `...inOrder(() => ids)` gives `from`, `at` and `step`; a place is an index then. More than 48 px
beside the list there is none.

| Answer | What |
|--------|------|
| `item(id)` | for the element of a thing: `v-bind`. `item(id, { keys: true })` when it has the focus itself and no grip: Space lifts, Enter stays its own. The element may be a `<button>`, and a handle inside one may be a thing of its own (Lanes: a bar and its two ends) |
| `grip(id)` | for its handle, a `<button type="button">` with an icon; brings its name along. `grip(id, { press })`: a click, a tap or Enter calls `press`, which opens the menu with the ways that need no drag; Space lifts all the same |
| `Words` | a component, once beside the things: the live region and the help for the keys |
| `lift` | what is in the hand, or null: `ids`, `by` (`pointer`, `keyboard`), `spot`, `moved`, `mod` (Ctrl or Cmd is held), `size` |
| `move(id, spot)` | the same without a drag, for "Move up" in a menu; what `along` answers comes along, what `from` holds back stays, one of a selection too. Its promise says whether it went: a dialog waits for that before it closes |
| `stop()` | forgets everything without a word: another account |

```vue
<script setup lang="ts">
const drag = useDrag({
  ...inOrder(() => stops.value.map((stop) => stop.id)),
  // Moves it in `stops` at once and asks the server; refused, it goes back and a toast says why (`change` of ui/undo.ts).
  drop: ({ ids: [id], spot }) => moveStop(id, spot),
  name: ([id]) => stopOf(id).name,
  where: (spot) => t('ui.dragPosition', { n: spot + 1, total: stops.value.length }),
})
// Without a drag: from the menu on the grip.
const waysOf = ({ id }: Stop) => {
  const at = stops.value.findIndex((stop) => stop.id === id)
  return [
    { label: t('ui.moveUp'), icon: 'arrow-up', disabled: at === 0, run: () => drag.move(id, at - 1) },
    { label: t('ui.moveDown'), icon: 'arrow-down', disabled: at === stops.value.length - 1, run: () => drag.move(id, at + 1) },
  ]
}
const lifted = computed(() => stops.value.filter((stop) => drag.lift.value?.ids.includes(stop.id)))
// Until it goes somewhere, and where letting go puts it back, the list stands as it did.
const going = computed(() => (drag.lift.value?.moved && drag.lift.value.spot !== undefined ? drag.lift.value : null))
const shown = computed(() => withGap(stops.value, going.value, going.value?.spot, lifted.value))
</script>
<template>
  <template v-for="entry in shown" :key="entry.kind === 'gap' ? 'gap' : entry.item.id">
    <!-- The same rows, so that it is as high as they are, whatever each of them says. -->
    <li v-if="entry.kind === 'gap'" inert><StopLine v-for="stop in lifted" :key="stop.id" :stop="stop" /></li>
    <li v-else v-bind="drag.item(entry.item.id)" :data-hidden="entry.hidden || undefined">
      <StopLine :stop="entry.item" />
      <Menu :items="waysOf(entry.item)">
        <template #trigger="{ toggle, expanded }">
          <button type="button" v-bind="{ ...drag.grip(entry.item.id, { press: toggle }), ...expanded }"><Icon name="grip-vertical" /></button>
        </template>
      </Menu>
    </li>
  </template>
  <drag.Words />
</template>
<style scoped>
[data-hidden] { display: none; }
[data-lifted="pointer"] { opacity: var(--ui-disabled-opacity); }
</style>
```

`useSent(data, there)` holds what was moved at its new place while it is on its way: lay its `places` over the data
before drawing, and give `send(places, answer, refused)` the promise in `drop`. They hold until the answer, then until
`there(id, place)` finds it in `data`, two seconds at most: a push may come after its answer, and bring one thing before
another. Refused, a thing falls back to where it was sent before, else to the data, and `refused(failure, ids)` hears
which ones did: none that was moved again meanwhile. An answer of `false` falls back without a call: whoever answers that has
said why, as [undo](undo.md)'s `change` does.

`useDragKeys(group, moves, more)` lists Space, the arrows and Escape in the overview behind "?", and the letters the piece
has besides, under the name of the piece. It only says them: Board, Lanes and LoadGrid call it.

`withGap(items, lift, index, lifted)` is the list as it is to be drawn: a gap at the place, the originals hidden. Until
`lift.moved`, and where there is no `spot`, give it null: letting go leaves the list as it is, and so it is drawn, also
when the things in the hand do not stand beside each other (the demo).
`indexAmong(elements, at, axis?)` is the index a point falls to, counted where the elements rest, not where they slide.

## By hand

- Mouse and pen: after 4 px, on the grip or anywhere on the thing except its buttons and fields. A link in it is not followed.
- Finger: on the grip at once, on the thing after resting 400 ms; moving earlier scrolls.
- Within 48 px of an edge, at most a quarter of the box, whatever lies there scrolls, also while the pointer rests,
  once it has gone 8 px that way: what was picked up at the edge does not run off. The scrollers of the lifted thing
  go on up to 48 px past their edge. What sticks to an edge says how much it covers with `scroll-padding`, for the page
  `base.css` does: the 48 px begin beside it.
- Escape, or a drop over nothing, puts it back; the button that is still down then opens nothing. Before it became a
  drag Escape ends the press, too.
- The focus stays with a thing that had it when it was pressed, also where it lands; one that had none gets none.
  When it went into something and is not here any more, the next one has it at once, or the one before; a refusal
  gives it back.

## Keys

- A button or a field in a thing keeps its own Space.
- On the grip: Space or Enter lifts, the arrows move, Space or Enter puts it down, Escape puts it back. So does
  leaving the grip. Where the grip has a `press` of its own, Enter opens that and Space lifts. While a pointer drags the keys do nothing, except Escape.

## Motion

The copy follows the pointer without delay and flies into its place when it is let go (`--ui-ease-spring`). Give the
list `<TransitionGroup name="ui-list">` and the others make room; not while a key moves it (`lift.by`), where the next
press comes before they have arrived. Without motion everything stands at its place.

What a place means is seen before letting go: compute times, sums and numbers from the list as it is shown. The copy
follows what stands in the lifted thing.

## Gotchas

- A place is plain data, a string, a number or an object of these: two are the same when their JSON is.
- Change the page in `drop` itself, before the server answered: the copy flies to where the thing stands then.
- While a pointer drags, never move or remove the lifted element: a finger's events end with the element they began
  on. `withGap` marks it `hidden` (`[data-hidden] { display: none }`) and draws a gap.
- Somebody else may take a thing out of the list meanwhile: an index is past the end then. Clamp it in `where` and `drop`,
  and look there whether what it goes into still takes something: `drop` answers `false` and it stays. When the lifted thing
  itself is taken away it falls out of the hand, that is said, and the next one has the focus; one of a selection only leaves the selection.
- Give the things `user-select: none`: a finger that rests would select a word on iOS.
- Use `label` where the thing goes into something else: a copy would fly back to its row.
- A copy keeps its look because it hangs in the same parent. Table rows get a label by themselves.
- Everything that can be dragged also needs a way without dragging (WCAG 2.5.7): `move` in a menu on the grip.
- With several in the hand make the gap as high as all of them, or the page jumps when they are lifted.
- The failure is said, not shown: a rejected `drop` needs a toast; [undo](undo.md)'s `change` brings one, with the way
  back. What was moved again meanwhile is not named in the failure of the move before it.
