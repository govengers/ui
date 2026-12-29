---
name: ItemList
tier: primitive
group: Lists
line: Rows of two lines to work through by key, one of them open beside the list
intent: [item list, inbox, queue, master list, message list, mail list, to-do, worklist, triage, list beside details, two-line rows, J and K, conversation list, swipe rows]
uses: [Button, Checkbox, Icon, Skeleton, Tooltip, changed, focus, rows, selection, shortcuts, submit, swipe]
livewire: false
status: ready
laws: [fittss-law, law-of-common-region, millers-law, doherty-threshold]
---

# ItemList

Things to work through, one after the other: messages, approvals, faults, bank lines. Each has two lines, one of
them is the current one, and what it holds stands beside the list. A row that is done leaves, the others close
up, and the mark and the focus go on to the next. New ones wait while somebody is in the list, so nothing moves
away from under a finger.

## When to use it

- The first of the [Panes](../Panes/Panes.md) of a mailbox, an approval queue, a board of faults, a chat.
- A short list of things to choose from on a page or in a Drawer, each more than a word.

## Use something else when

- Values are compared from row to row, or sorted by more than one thing: [Table](../Table/Table.md).
- Things stand inside things, like folders: [Tree](../Tree/Tree.md).
- A choice in a form: [RadioGroup](../RadioGroup/RadioGroup.md) with cards, [Select](../Select/Select.md).
- What happened, in the order of time: [Activity](../blocks/Activity/Activity.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ItemList.vue`, `items.ts` | to use it: skim; to change it: read | rows, keys, who comes next |
| `ItemRows.vue`, `ItemRow.vue`, `row.css`, `ItemList.css` | to change the look | one row; heads, bar, states |
| `useHeld.ts` | to change what waits | when new rows are held back |
| `usePull.ts` | to change the pull of a finger | the sign under the row, the way out and back |
| [rows](../rows.md) | to change the motion | closing up, travelling |

Do not load:

| Skip | Why |
|------|-----|
| `ItemList.demo.vue` | the gallery; only for a change to the demo |
| `*.test.ts` | tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | string | required | names the list, and its keys in the overview |
| `items` | `ListItem[]` | `[]` | the rows, without groups |
| `groups` | `ItemGroup[]` | - | the rows in groups with a heading and a count; an empty group shows only with `empty` |
| `v-model` | string or null | - | the current one's id. The list changes it itself when that row is gone |
| `v-model:selected` | string[] | `[]` | ids of the ticked ones |
| `v-model:folded` | string[] | `[]` | ids of the folded groups |
| `of` | string or number | - | what it is a list of: the tab, the search, the order. With another value the rows stand at once, from the top, and nothing waits |
| `follow` | boolean | `true` | `false`: arrows move the focus alone, Enter opens. For rows that lead to a page of their own |
| `selectable` | boolean or `'only'` | `false` | rows can be ticked. `'only'`: nothing opens, as in a Dialog that asks which of them; a press anywhere on the row ticks it, the row is the checkbox, and Escape is left to the Dialog |
| `loading`, `loadingRows` | boolean, number | `false`, 6 | rows that are there stay. The shape of those to come keeps the place of `#lead` |
| `error` | string | - | why it could not be read. Rows that are there stay, with the sentence under them |
| `rowAttrs` | (item) => attributes | - | on the row: what `useDrag` binds |
| `pulls` | (item) => `{ right, left }` | - | what a finger does that pulls the row aside, each `{ label, icon, tone, run }`: right for done with it, left for later. One word each. Nothing happens before that word could be read, however quick the flick was. Return the promise of the call: until it answers no key and no tick reaches the row; when it is refused, the list says why, and offers it again while the row is in sight and its pull still has that label. The same must be found in `action` or in what the row opens |
| `level` | 2, 3 or 4 | 3 | of the groups' headings |

| `ListItem` | Notes |
|------------|-------|
| `id`, `title` | the title wraps to two lines at most; what is cut of it or of `text` is shown on hover and to the keys |
| `end` | end of the first line: an amount, a time |
| `text`, `note` | second line, one line high; `note` stands at its end: until when |
| `tone` | `warning` or `danger`: colours the note |
| `icon` | before the lines, where rows are of different kinds |
| `unread` | `true` stands out and is said, `false` steps back; without it rows are all the same |
| `to` | the row is a link |
| `still` | nothing opens: the keys go to the row and it is read out, only its `action` can be pressed |

`ItemGroup`: `id`, `label`, `items`, `count` (when more exist than are here; `false` shows none), `folds`, `empty`.

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | item | a row was pressed or opened with Enter; not when an arrow key went over it |
| `retry` | - | the button beside `error`; it shows only when this is bound |

## Slots

| Slot | Props | What |
|------|-------|------|
| `lead` | `{ item }` | before the lines, instead of the icon: an Avatar |
| `title`, `end`, `text`, `note` | `{ item }` | instead of what the item says, where it is more than text |
| `action` | `{ item }` | the one thing done with a row without opening it: a small ghost Button |
| `groupEnd` | `{ group }` | at the end of a group's head |
| `bulk` | `{ selected }` | in the bar of the ticked ones |
| `empty` | - | instead of "No results" |

## Functions

| Function | What |
|----------|------|
| `next()` | marks the next in its group, takes the focus along and returns its id. Call it before you change the row: what stands beside the list goes straight from one to the next |
| `focus(id?)` | puts the focus on a row, by default the current one |

```vue
<script setup lang="ts">
const list = useTemplateRef('list')
const approve = (id: string) => { list.value?.next(); own(() => send(id)) }
</script>
<template>
  <ItemList ref="list" v-model="current" label="Approvals" :groups="groups" @open="show">
    <template #action="{ item }"><Button size="sm" @click="approve(item.id)">Approve</Button></template>
  </ItemList>
</template>
```

## Keys

| Key | What |
|-----|------|
| Tab | into the list, to the current row, then to its box, its action, and out |
| Up, Down, K, J | the previous and the next row, on the same control: from action to action |
| K, J elsewhere, when it is the list of the page's only [Panes](../Panes/Panes.md) | the same, and the focus stays where it is; right on arrival, too. With several Panes on the page only in its own |
| Home, End | the first, the last |
| Enter | opens |
| X | ticks |
| Shift with Up, Down, K, J, a press | ticks a range |
| Ctrl or Cmd with A, or with a press | ticks all, ticks one |
| Escape | clears the ticks |

While a key is held the mark goes along, and `v-model` follows when it comes to rest, when the key is let go and before
any other key or press does something: that is always about the marked row.

## Motion

Rows close up, travel to another group and come in through [rows](../rows.md), also when a group folds, and what stands under the
list goes with them; nothing moves when `of` changes, and nothing for a key. To a row that has just come and is opened by the
page, a file somebody has sent, the list glides in `--ui-duration`. A row that is pulled goes with the finger; one that is still there after `run`
comes back. Reduced motion fades only.

## Agent

Rows carry `data-row`, the current one `aria-current`. Put `data-action` on what stands in `action`.

## Gotchas

- Give `of` the search and the tab. Without it a list whose rows changed by less than half looks like the same
  list, and new rows wait.
- A new row waits while the pointer, a finger or the focus is in the list or it is scrolled down, and so does a group that
  begins with it; "2 new" lets them in.
  What the person brought about (`own` of [changed](../changed.md), `useUndo`, `useSubmit`) comes at once.
- It has no height of its own: put it into something that scrolls. [Panes](../Panes/Panes.md) and a `flush` [Card](../Card/Card.md) set
  `--ui-list-ground` to their ground; without it the heads that stick have the page's. `--ui-list-p` is how far the text of
  the rows stands from the edge of the list; in a `flush` Card that is where its title stands, 0 in a look whose cards
  are no boxes. `--ui-list-out` is how far their ground then reaches past it.
  `--ui-list-text` is the width of `text` from which on a `note` goes to a line of its own, 4rem; with `auto` nothing of it is cut for a note.
- With hardly any room, as with large text on a phone, amount, note and action go under the name; no name is cut.
- One action per row. More of them belong to what stands open. It is not printed, and neither is the box.
- What a pull or an action does away with needs a way back: run it through `change` of [undo](../undo.md).
- The bar counts what is ticked and not in sight, under another search or in a folded group: "5 selected, 2 not
  shown". What `bulk` does is done with those, too. When that must not be, take them out of `v-model:selected`.
- Hundreds of rows are fine; thousands want a search or pages first.
- `follow` with a request per row: the model waits 150 ms while a key is held, a tap on a key asks at once.
