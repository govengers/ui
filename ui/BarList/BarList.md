---
name: BarList
tier: primitive
group: Figures
line: The largest first: names, bars, amounts and each one's share of the whole
intent: [leaderboard, top list, top ten, breakdown by category, bar list, ranking, horizontal bars, largest customers, share of revenue, profit and loss by branch]
uses: [Button, ShareBar, Skeleton, focus, format]
livewire: false
status: ready
laws: [von-restorff-effect, law-of-common-region]
---

# BarList

A ranking: each row has a name, a bar, the amount and, of a known whole, its share. In a wide place a row is one
line, in a narrow one the bar goes under it, and with large letters on a phone the amount does too. Otherwise bar and
amount stand on the first line of the name. All amounts stand under each other.

## When to use it

- The five to ten largest of something: customers, countries, reasons for returns. What is left is one last row.
- Results that may be below zero: all bars start at one line and a loss goes the other way.
- Each row can lead to the record, or to the list with this one as its filter.

## Use something else when

- More rows, or more than one column of figures: [Table](../Table/Table.md).
- How it developed, or a comparison over time: [Chart](../Chart/Chart.md).
- How one whole is divided, in two to six parts: [ShareBar](../ShareBar/ShareBar.md).
- An amount against its limit: [Meter](../Meter/Meter.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `BarList.vue`, `BarList.css` | to use it: skim; to change it: read | the behaviour and the two forms of a row |
| `ui/ShareBar/shares.ts` | when changing it | how shares are rounded |
| `ui/tokens.css` | only when changing the look | `--ui-chart`, `--ui-chart-quiet`, `--ui-font-figures` |

Do not load:

| Skip | Why |
|------|-----|
| `BarList.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<BarList :label="t('revenue.byCountry')" :items="countries" :format="euro" :total="revenue" :others="t('revenue.others', { count: 11 })" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what is ranked: names the list for assistive technology; the page shows its own heading |
| `items` | `BarItem[]` | required | `{ key?, label, value: number \| null, detail?, to? }`; any order, it sorts them. `null`: not known, which is said |
| `format` | `(value: number) => string` | the number in the reader's locale | money without cents, minutes |
| `total` | `number` | none | the whole, with what is not listed: brings the shares. They add up to 100% |
| `others` | `string` | none | names the last row, `total` less the listed ones: "11 other countries". Not known while a listed one is not |
| `whole` | `{ label, to? }` | none | with `total`: the last line, ruled off as the look rules off its tables, "All 84 customers"; `to` leads to all of it |
| `order` | `value \| given` | `value` | `given` for names with an order of their own: age, size, stage |
| `highlight` | `string` | none | the key of the one it is about: its name and amount are bold and its row is `aria-current`; the bars of the others turn grey |
| `loading` | `boolean` | `false` | a placeholder, as long as there are no items; items that are there stay, their bars turn into the grey of `--ui-chart-quiet` after `--ui-loading-delay`; together with `error` Retry is busy |
| `rows` | `number` | `5` | rows of the placeholder: as many as will come |
| `error` | `string` | none | why it could not be read, with Retry; rows that are there stay above it |

## Events

| Event | Payload | When |
|-------|---------|------|
| `retry` | none | Retry was pressed |

## Slots

| Slot | Props | Purpose |
|------|-------|---------|
| `empty` | none | what is said without items; default "No data to show yet" |

## Motion

A bar goes from its old length to the new one, and when one passes another the rows slide to their new places, up to
ten of them. Nothing moves when it appears or when the list is another one. Reduced motion: it is simply there.

## Agent

A list named `label`; a row reads "Germany 148 customers €512,480 40%". With `to` its name is the link, underlined, and a press anywhere on the row, the bar too, opens it. Bars are hidden.
Retry has `data-action="retry"` and is named "Retry: <label>".

## Gotchas

- In a look that rules off its figures (`--ui-table-figure-rule`) that line stands in front of the amounts where a row has one line.
- Without `total` there are no shares and no line for `others`: the six largest are not the whole, and the piece cannot know what is missing.
- `total` smaller than its parts, or a part below zero, brings no share: there is no true one.
- Give `key` when two may have the same name, and wherever values change while it is seen: rows slide by it.
- The whole row takes the press of its link. No second link or button inside it.
- Over the whole width of a page a short bar stands far from its amount: give the list half of it, or a second line in `detail`.
- 0 has no bar. A bar is never cut to fit: the scale is the largest amount in either direction.
- Copying it copies `ui/ShareBar/shares.ts` and `ui/focus.ts` too.
