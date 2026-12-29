---
name: SwipeRow
tier: primitive
group: Lists
line: A row pulled aside to finish it or keep it for later, also by Button
intent: [swipe to archive, swipe actions, swipe left, swipe right, inbox zero, triage, snooze, dismiss a notification]
uses: [Button, focus, Icon, swipe]
livewire: false
status: ready
laws: [fittss-law, jakobs-law, doherty-threshold]
---

# SwipeRow

A row of a list that waits for one of two answers. A finger pulls it to the right to be done with it and to
the left to keep it for later. The ground behind it shows the sign of the action, and its colour and its word once letting go is
enough. Under a mouse and for the keys the same two are Buttons at the end of the row; on a phone "..." opens a line for them below it.

## When to use it

- What people work off one by one on a phone: notifications, messages that wait, approvals, small tasks.
- The two actions are the same on every row, and one press or one undo takes them back.

## Use something else when

- More than two actions, or different ones from row to row: a [Menu](../Menu/Menu.md) at the end of the row.
- One question with its values and consequences: [DecisionCard](../blocks/DecisionCard/DecisionCard.md).
- Many rows at once: [Table](../Table/Table.md) with a selection.
- Something that is pushed off the page, not out of a list: [swipe](../swipe.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `SwipeRow.vue` | to use it: skim; to change it: read | behaviour and look |
| [`swipe`](../swipe.md) | only when changing the pull | when it counts, how far is far enough |

Do not load:

| Skip | Why |
|------|-----|
| `SwipeRow.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what the row is about, "Seun Adeyi": it names the group of its actions |
| `right` | `SwipeAction` | - | pulled to the right: done with it, yes. Where one reads from right to left it is the pull to the left |
| `left` | `SwipeAction` | - | pulled to the left: later, no. Mirrored in the same way |

`SwipeAction` is `{ label, icon, run, tone?, action? }`: one word, an icon name, what happens, `primary` (default on the
right), `neutral` (default on the left) or `danger`, and the livewire call name.

```vue
<TransitionGroup v-within tag="ul" name="ui-list" class="rows" @before-leave="$event.inert = true">
  <SwipeRow
    v-for="item in waiting" :key="item.id" :label="item.from"
    :right="{ label: t('done'), icon: 'check', action: 'finishItem', run: () => finish(item) }"
    :left="{ label: t('later'), icon: 'clock', action: 'snoozeItem', run: () => snooze(item) }"
  >
    <RouterLink :to="`/c/${item.id}`">{{ item.from }}</RouterLink>
    <template #end><time>{{ time(item.at) }}</time></template>
  </SwipeRow>
</TransitionGroup>
```

```ts
const { change } = useUndo()
// Gone at once, back at its place when the server says no, and for ten seconds with an Undo.
const finish = (item: Item) => change({
  text: t('finished', { from: item.from }),
  do: () => { hidden.add(item.id); return connection.call(calls.finishItem, { id: item.id }, {}).catch((failure) => { hidden.delete(item.id); throw failure }) },
  undo: () => { hidden.delete(item.id); return connection.call(calls.reopenItem, { id: item.id }, {}).catch((failure) => { hidden.add(item.id); throw failure }) },
})
const waiting = computed(() => items.value.filter(({ id }) => !hidden.has(id)))
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `refused` | `(failure, side)` | `run` threw or its promise was rejected, and the row waited for it in the list: it is back. Say why, in the row or in a Toast |

There is none for what was done: `run` is a function, so that the row knows when it was answered.

## Slots

| Slot | Content |
|------|---------|
| `default` | the row. A link in it is not followed by a pull |
| `end` | a time or a count. Under a mouse the Buttons stand before it with their words where the row is 30rem wide or more, else in its place. At most 40 percent of the row |

`--ui-swipe-row-ground` (`--ui-surface`) is the ground of the row while it is aside; at rest it has none.

## Keys

Under a mouse Tab reaches both Buttons, and they show for it. On a phone it reaches "...", then the Buttons of the open row;
Escape puts them away, with the focus on "...". After either action the focus goes to the same one of the next row, or to its "...".

## Motion

It goes with the finger, leaves on from where it was let go (`--ui-duration-move`), and the rows below close up over it when the list is
a `TransitionGroup` named `ui-list`; with `v-within` of [rows](../rows.md) what stands under the list goes with them. With reduced motion it is out at once
and the list closes up without sliding. A Button only takes the row away: no ground, no slide. While a server is asked, a ring
turns in place of the sign, or in the Button, once that takes longer than `--ui-loading-delay`; the other action is off meanwhile.
A flick does nothing that the ground has not said before: only the way counts, not the speed. It is far enough after 30 percent
of the row, and not before the sign and the word can be read.

## Agent

Every action is a Button with the `data-action` you name in `action`: the call it makes. One that only changes the page has none.
Where there is no mouse they are behind the Button "Actions for ..." of their row.

## Gotchas

- `run` takes the item out of the list at once, so that nothing waits for the server; `useUndo().change` puts it back when it is refused,
  and its toast says why. Without that both are the page's: a row that is gone hears no refusal, so `refused` is not sent.
- A row still in the list when `run` is answered, or refused, comes back; there `refused` is where you say why.
- "Later" may ask until when: `run` opens a [Dialog](../Dialog/Dialog.md) and answers when it is closed. The row waits aside, and
  comes back when nothing was chosen; `Later, and until when` in the demo.
- A second press within 350 ms does nothing, in any row: the next one has come up under the pointer by then, and it may be the second half of a double click.
- The root is an `li`: put it into a `ul` with `position: relative`.
- No red for what an Undo takes back, and no swipe for what cannot be taken back at all.
- It pulls sideways, so not inside something that scrolls sideways itself.
