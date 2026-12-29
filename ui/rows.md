---
name: rows
tier: primitive
group: Modules
line: Rows that come, go and travel while the reader keeps the place
intent: [list animation, flip, reorder animation, row removed, scroll anchoring, live list, insert on top, transition group]
uses: [scroll, tempo]
livewire: false
status: ready
laws: [doherty-threshold, law-of-common-region]
---

# rows

`useRows()` moves the rows of a list from where they were to where they are. The row under the eye stays
where it is on the screen, also when something came or went above it; the others slide, one that is gone fades
where it stood, one that changed its group travels there above the rest. Only what can be seen is moved. To know
what that is every row is looked at before and after a change: 0.4 ms for 500 rows, 5 ms for 5,000. A single
file, `ui/rows.ts`; [ItemList](ItemList/ItemList.md) and [Tree](Tree/Tree.md) have it built in.

## When to use it

- A list of your own whose rows come, go or change their group while somebody reads it.

## Use something else when

- A short list without groups that never scrolls: `<TransitionGroup name="ui-list">` with [motion.css](tokens.md), and with `v-within`
  from here where it can stand at the foot of a page.
- Rows that people put in order: [drag](drag.md).
- Whether it should move at all: [Showing a change](../patterns/showing-a-change.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `rows.ts` | to change it | the measuring and the movement |

Do not load:

| Skip | Why |
|------|-----|
| `rows.test.ts` | tests are not copied and not needed to use it |

## useRows

`useRows(root, options)`: `root` is a ref to the element around all groups, `position: relative`.

| Option | What |
|--------|------|
| `ids` | a function that gives the ids in their order, the heads of groups among them. Each element has its id in `data-row`, a head also `data-row-head` |
| `of` | what it is a list of: the tab, the search. With another value it is another list, which is simply there, from its top. Without it a list of which fewer than half the rows stayed is another one |
| `folded` | the rows in a folded group: they are not in `ids`, and folding many of them is no other list |

```ts
const root = useTemplateRef<HTMLElement>('root')
useRows(root, { ids: () => groups.value.flatMap(({ id, items }) => [`head:${id}`, ...items.map((item) => item.id)]), of: () => query.value })
```

| Function | What |
|----------|------|
| `useGoOn(none, { states, rows, go })` | "Retry" stands in `none`, in the place of the rows, and is gone while they are read once more: whoever pressed it and stayed goes on in the rows (`go`), or at the button again when it failed again |
| `reveal(row, glide?)` | scrolls the box around a row until the row is seen whole, clear of its `scroll-margin`; the page stays. `glide` for the eye to follow ([scroll](scroll.md)), never for a key |
| `useMark(current, foreign?)` | the marked row, `{ marked, mark(id, held) }`: ahead of the model while a key is held, and the model follows when the key is let go, another one is pressed, or after 150 ms. `foreign(id)` when the page marked another one itself |
| `park(row, on)` | takes the controls in a row out of Tab's way, and with `on` puts them back: in the row Tab goes to |
| `roomOf(box)` | for a list that moves its rows in another way: call it before they change, and what it gives when they have. What stands under the list goes with them |
| `vWithin` | `v-within` on a `<TransitionGroup tag="ul" name="ui-list">`: its rows slide only to another place in the list, and what stands under it goes with them; `v-within="false"` while they do not slide. Without it they also slide when the page got shorter and the whole list stands elsewhere |
| `scrollerOf(element)` | the box that scrolls it, or the page |
| `follows(before, now)` | whether at least half of the longer list is in both: less than that is another list |

## Motion

The classes `ui-list-*` of `motion.css`, so a look and reduced motion change them there. A new row fades in; where
another one is still leaving its place it waits for that (`data-follows`), and both are there at the same time. What is under
way when the next change comes goes on from where it is seen. What stands under the list goes with its rows: the place
of the list grows and shrinks in the same time.

## Gotchas

- A row that travels has `data-travels`: give it a ground and `z-index: 1`, or the texts lie over each other.
- The picture of a row that is gone hangs in `root`, `inert` and without ids: rules that need a parent between
  the two do not reach it.
- Two elements with the same `data-row` in one list are one too many.
