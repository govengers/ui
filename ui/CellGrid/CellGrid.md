---
name: CellGrid
tier: primitive
group: Figures
line: Up to 500 things at once, one cell each with its state in shape and colour, one of them opened or found
intent: [heatmap, status grid, test results, warehouse map, bin occupancy, rack, import rows, run history, matrix, eval cases]
uses: [Button, Icon, Skeleton, Tooltip, focus, format]
livewire: false
status: ready
laws: [von-restorff-effect, law-of-similarity]
---

# CellGrid

One small cell per thing: test cases, bins of a rack, rows of an import. The normal case is plain, every other state
has a colour and an icon, and `danger` is a solid cell, so the three that matter stand out of four hundred. The name of the cell under the pointer
or the focus stands below, in line with it; at rest that line names the few that are wrong, or the few somebody asked for.

## When to use it

- Which of many things are not as they should be, where a list would be 40 rows of "fine".
- Where something stands: racks with `columns`, `across` and `down`, how full a bin is with `level`, and a search
  that marks it with `found`.
- `show="cells"` in a row of a [Table](../Table/Table.md): the last 30 runs of a job.

## Use something else when

- Each thing needs more than a word and a state: [Table](../Table/Table.md).
- A few things with their state in words: [StatusTile](../StatusTile/StatusTile.md).
- How many of each, and not which: [ShareBar](../ShareBar/ShareBar.md).
- A number per day or per hour, more or less of it: [Chart](../Chart/Chart.md) with bars. Cells have states, no colour scale.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `CellGrid.vue`, `CellGrid.css`, `cells.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `CellGrid.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what the cells are; the name of the grid, not shown |
| `groups` | `readonly CellGroup[]` | required | `{ key, label?, part?, cells, columns?, across?, down? }`. Without `columns` as many cells stand side by side as fit. `part` is what several groups belong to, the building of a rack: those that follow each other with the same one stand under it as their heading |
| `states` | `readonly CellState[]` | `[]` | `{ key, label, icon?, tone? }` in the order of the legend, which counts them. The normal case has no icon. `danger` for what needs somebody now: its cells are solid, the other tones only tinted |
| `modelValue` | `string \| null` | none | with `v-model`: the key of the open cell, `null` for none. Without it cells can only be read |
| `state` | `string \| null` | none | with `v-model:state`: the state the legend filters by, `null` for none, `''` for "Not known yet"; one that is not among `states` counts as none |
| `found` | `readonly string[] \| null` | `null` | the keys a search found: marked, the others lose their ground. With a `state` only what fits both is lit and counted. `null`: nobody searches |
| `size` | `sm \| md \| lg` | `md` | 24, 40 or 72 px wide; `lg` has room for an amount |
| `names` | `boolean` | `true` | `false` where a list beside the grid names the few already, or the open one stands beside it: the line below then speaks only for the pointer and the focus on another cell, over the gap under the grid, which wants `--ui-space-6` |
| `cellAttrs` | `(cell) => attributes` | none | on the element of a cell: what [`useDrag`](../drag.md) binds, `item(cell.key, { keys: true })`. While something is in the hand, `found` with the cells that have room lets the others fade |
| `target` | `string` | none | the key of the cell something would land in |
| `show` | `all \| cells` | `all` | `cells`: one row of small marks for a table, named by its counts |
| `loading` | `boolean` | `false` | empty places while there are no cells; cells that are there stay and lose their ground after a moment, but for `danger` |
| `loadingCells` | `number` | `40` | how many places |
| `error` | `string` | none | why it could not be read, with a button to try again; under the cells when some are there |

A cell is `{ key, label, text?, note?, state?, level? }`. `key` is its own in the whole grid, not only in its group: two racks
with a bin "1" each need "A-1" and "B-1". `label` is its whole name and says the `text` too, which is the number or short code inside it; a longer one ends in an ellipsis.
`note` is a quieter second line in cells that are `lg`: how much, and of what. Under 24 rem of the grid's own width, a phone, one that is too long goes on after a dash, "TU-" and "6060", and the cells are higher: keep it to six or seven letters for a phone.
`level` is how full it is, 0 to 1; more than 1 is too much, red behind a line at the limit; below 0 it is a fault and not drawn. `null` in `cells` is a place
without a cell. A cell without one of the `states` is dashed and says "Not known yet". With `level` 0 it is empty:
only the board of its shelf, so what holds something is seen first. A state that only empty cells have ("Free place") says so by its own name, and its key in
the legend is a board too.

```vue
<CellGrid v-model="open" v-model:state="outcome" label="Refund cases" :groups="cases" :states="outcomes" />
<CellGrid v-model="bin" label="Bins in hall 2" :groups="racks" :found="hits" size="lg" />
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string` | a cell was pressed |
| `update:state` | `string \| null` | a state of the legend was pressed; `null` when it was the chosen one |
| `retry` | none | the button beside `error` |

`focus(key)` on the ref puts the focus on a cell: after a search, or when what it opened closes again.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `empty` | none | the sentence for no cells, "No quotes to check yet." |

## Keys

| Keys | What |
|------|------|
| `Tab` | to the grid and out of it: one stop, at the cell where you were last |
| `Left`, `Right` | from cell to cell in reading order, also from group to group |
| `Up`, `Down` | the row above or below, at the nearest cell; in a rack (`columns`) not beyond it |
| `Home`, `End` | the first and the last cell of the row, with `Ctrl` of all |
| `Page Up`, `Page Down` | the first cell of the group before or after |
| `Enter`, `Space` | opens the cell, with `v-model` |

While a state is chosen or something was found, the keys go only to these cells: four refused rows of 480 are four steps. When nothing was found the
grid is no stop. Up to twelve are named below (three and "5 more" when there are more than four), and that line stays on the screen while the grid is.

## Motion

A state that comes in fades to its colour in `--ui-duration`, its icon with it; a bar grows to its new level in
`--ui-duration-slow`. Nothing moves when the grid comes to the page.

## Agent

`role="grid"` named by `label`, a `rowgroup` per group, named by its `part` and `label`, a `gridcell` per cell, named with everything it shows:
"A-06-1: Lifting column, 650 mm, 24, 20% over, Can be taken". With `v-model` cells are buttons with `aria-selected`; states
are buttons with `aria-pressed`. How many a search found is a `role="status"`, what went wrong a `role="alert"`; the
button beside it is `data-action="retry"`, and the focus stays in the grid when it goes.

## Gotchas

- 500 cells at most; it draws them all. More: groups that open one by one, or a [Table](../Table/Table.md) with a filter.
- Ask for what somebody can take or fill as a state of its own ("Free place"): the legend then counts it and filters by it.
- `show="cells"` writes `error` in place of its marks when there are none; when some are there, let the table say it.
- Beside `show="cells"` the row says the numbers in words, "4 failed, 1 stopped": the marks show when, not how many, and only
  a mouse reads their tooltip.
- Give the states that matter an icon of their own shape; two states with the same icon differ by colour alone.
- A cell is drawn again when one of its values changed, whether you hand over a new object or not. Five hundred of them are cheap.
- What is not asked for steps back and still opens with a press: a neighbour of what was found is often the next question.
- What a cell opens stands beside the grid or in a [Dialog](../Dialog/Dialog.md), not in the cell.
- On a touch screen cells that can be pressed are at least 44 px wide, so a grid of 200 is several screens long.
- A rack wider than its place scrolls sideways; its cells get no narrower than 44 px.
- On paper the cells go on in the next line where the sheet ends, and a wide rack gets as narrow as the sheet.
