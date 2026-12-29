---
name: Tree
tier: primitive
group: Lists
line: Folders in folders: opened, chosen, renamed in place, moved, with columns if need be
intent: [tree view, folder tree, file explorer, hierarchy, nested list, treegrid, chart of accounts, org structure, collapsible tree, drop on folder]
uses: [Button, Field, Icon, Input, Skeleton, Tooltip, changed, drag, listbox, rows, submit]
livewire: false
status: ready
laws: [jakobs-law, law-of-proximity, millers-law, fittss-law]
---

# Tree

Things that hold other things: folders, a chart of accounts, the floors and rooms of a house. It has the keys every
tree has and is one stop of Tab. A name is typed where it stands, a node goes into another one by mouse, finger or
keys, and what is in a node may come only when it is opened. With columns it is a table whose rows fold.

## When to use it

- Filing: folders beside what is in them, and papers that are put into them.
- Sums that consist of sums: accounts, cost centres, a bill of materials.
- A structure that people build and change themselves.

## Use something else when

- The areas of an application: [NavList](../NavList/NavList.md) has groups that fold.
- One level: [ItemList](../ItemList/ItemList.md) with groups, or a [Table](../Table/Table.md) with groups and sums.
- A choice in a form: [Combobox](../Combobox/Combobox.md) with the path as its hint.
- A few parts that open and close: [Disclosure](../Disclosure/Disclosure.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Tree.vue`, `tree.ts` | to use it: skim; to change it: read | keys, names, moves, what comes late; the rows |
| `TreeRow.vue`, `TreeRow.css`, `line.css`, `Tree.css` | to change the look | one node, the hairlines, the columns |
| `TreeName.vue` | to change how a name is typed | the field in the row |
| `sight.ts` | copy it too | in a very long tree the controls of a row come when it is seen |
| [drag](../drag.md) | things from beside it go into it | `at` belongs into its options |

Do not load:

| Skip | Why |
|------|-----|
| `Tree.demo.vue` | the gallery; `load`, `rename`, `create` and a drag from outside are written out there |
| `*.test.ts` | tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | string | required | names the tree, and stands over the names where there are columns |
| `nodes` | `TreeNode[]` | required | |
| `v-model` | string or null | - | the id of the chosen one. Set from outside, it is opened up to and brought into sight |
| `v-model:expanded` | string[] | `[]` | ids of the open ones |
| `columns` | `{ key, label, align }[]` | `[]` | beside the names. The ones that hold others are read as sums and stand out. Under 30rem the last one stays at the end, the others go under the name, in the head, too |
| `press` | `choose` or `toggle` | `choose` | what a press does on one that holds others. `toggle` where only what is in it can be chosen |
| `follow` | boolean | `true` | `false`: arrows move the focus alone, Enter chooses |
| `load` | `(id) => Promise` | - | gets what is in a `late` one; its `children` are there when it is answered |
| `rename` | `(id, name) => unknown` | - | with it names can be typed. A rejected promise keeps the field open, with its reason. Another name can be begun as soon as this one is taken |
| `create` | `(parent, name) => unknown` | - | makes a new one; answer with its id and it is chosen |
| `check` | `(name, id, parent) => string` | - | why a name does not do, before it is sent. It stands under the field, also when somebody has gone on; Escape gives the name up. Closing the folder over it does not |
| `move` | `(id, to) => unknown` | - | with it nodes are dragged into others; `to` is null for the top |
| `accepts` | `(id, to) => boolean` | folders and the top | what may go where. A `late` one takes things before it was opened: `move` tells the server, and `load` brings them with the rest |
| `target` | string or null | - | where something would land that is dragged elsewhere on the page |
| `loading`, `error` | boolean, string | - | on the first time; `error` is a sentence |

| `TreeNode` | Notes |
|------------|-------|
| `id`, `label` | |
| `children` | what is in it. An empty list is a folder with nothing in it; without a list it is no folder |
| `late` | there is something in it that is not here yet |
| `to` | where it leads, when choosing it goes to a page: its name is a link then, so that it opens in a new tab. Going there on a plain press stays with the page, by `v-model` or `open` |
| `locked` | why it stays as and where it is, as a sentence. It gets a lock that says so |
| `icon`, `count`, `cells` | a sign (`folder` opens with it); how many things are in it; the columns by their key |

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | node | pressed, or opened with Enter; not when an arrow key went over it |
| `retry` | - | the button beside `error`; it shows only when this is bound |

## Slots

| Slot | Props | What |
|------|-------|------|
| `lead` | `{ node, open }` | instead of the icon |
| `end` | `{ node }` | its own controls, a Menu; with a mouse they come with the pointer, in the place of the count |
| `cell` | `{ node, column }` | what stands in a column, where it is more than text |
| `empty` | - | instead of "Empty" |

## Functions

`rename(id)` and `add(parent)` open the field, for a menu and a button; null is the top. `show(id)` opens what it is
in. `focus(id?)`. `move(id, to)` moves it as a drag would, for "Move to" in a menu: with it nothing needs a drag. Into a
folder that is not read yet it does nothing, the tree does not know it: there the page calls its own `move`.
`at(x, y, ok)` gives the node under a point, for things dragged from outside. Over a folder that `ok` refuses there is
none, and never the one around it:

```ts
const drag = useDrag<string | null>({
  at: (x, y) => tree.value?.at(x, y, (to) => to !== null && mayGoInto(to)),
  // from, step, drop, name, where
})
const target = computed(() => drag.lift.value?.moved ? drag.lift.value.spot : undefined) // :target="target"
```

## Keys

| Key | What |
|-----|------|
| Up, Down, Home, End | over all that is seen |
| Right | opens, then goes in |
| Left | closes, then goes to the one it is in |
| Enter | chooses |
| letters, digits | the next name that begins with them, else the next one whose number or other column of words does |
| `*` | opens all that stand beside it |
| F2 | types its name; Enter saves, Escape leaves it |
| Space | lifts it where nodes can be moved: arrows, then Space again; else as Enter |

## Motion

What is under an opened node comes in and the rest makes room through [rows](../rows.md); a count that the person
changed is tinted for a moment. Nothing moves for an arrow key.

## Agent

`role="tree"`, with columns `treegrid`; nodes carry `aria-level`, `aria-expanded`, `aria-selected` and `data-row`
with their id. The field has `name="name"`.

## Gotchas

- Things filed from beside it need a way without a pointer, too: a [ValuePicker](../ValuePicker/ValuePicker.md) or a Menu
  "Move" on each, with the same function as the drop.
- Moving and deleting need a way back: run them through `change` of [undo](../undo.md).
- A folder that has to stay is `locked`, with why: then nothing of the page can lose it.
- `load` must bring `children`, an empty list too. Without them it counts as failed.
- Several can be dragged from beside it, but one node at a time: a tree has no ticks.
- A closed node that holds the chosen one is tinted, so nobody has to search for where they are.
- A thousand rows open in 160 ms and take 5 ms for an arrow key, with a Menu in every row 9. From 200 rows on what
  stands in `end` comes when the row is seen.
- A name goes on over more lines rather than being cut. Under 16rem, as with large text on a phone, the signs go,
  count and sum stand under the name, and only the row one is at has its controls.
