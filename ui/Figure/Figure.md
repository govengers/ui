---
name: Figure
tier: primitive
group: Figures
line: One number with its name and comparison, which says by how much your own action changed it
intent: [key figure, kpi, big number, headline figure, amount, balance, total, difference, comparison, running total]
uses: [Icon, Skeleton, changed, format]
livewire: false
status: ready
laws: [doherty-threshold, von-restorff-effect]
---

# Figure

A number, its name above it, and one line under it: what it is compared with, or a note. When the person's own
action changes the number, that line says by how much for a moment and is then what it was. A change by
somebody else is a new number and nothing more.

## When to use it

- The one number that leads a page (`size="lg"`), and the two or three that support it.
- A sum that answers to what the person does beside it: what is left on the account while bills are ticked.
- The parts of a proof side by side: ledger, open lines, bank.

## Use something else when

- A tile on a dashboard with a card, a word for its state and a link: [StatusTile](../StatusTile/StatusTile.md).
- An amount against a limit: [Meter](../Meter/Meter.md).
- A number in a sentence or a table that should show the change: [changed](../changed.md) alone.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Figure.vue` | to use it: skim; to change it: read | the behaviour |
| the card of `changed` | for the difference after an action | `own()` marks what the person did |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Figure.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | what the number is |
| `value` | `number \| null` | required | `null`: not known, which is said |
| `format` | `(value: number) => string` | the number in the reader's locale | money, a percentage |
| `unit` | `string` | none | small behind the number, "pcs" |
| `size` | `sm \| md \| lg` | `md` | `lg` takes the whole width and is there once per page |
| `align` | `start \| end` | `start` | `end` under a column of amounts |
| `compare` | `{ value: number; label: string }` | none | what it was; the label goes on after "more than": "in October", "a week ago". A plain whole number counts things, "2 fewer than"; one with a `format` or a `unit` is an amount, "2 less than" |
| `relative` | `boolean` | `false` | the comparison in percent |
| `better` | `more \| less` | none | which way is good: colours the comparison. Left out it is neither |
| `formatDifference` | `(value: number) => string` | `format` | for a difference that is written another way: "1.3 points" between two percentages. Without a plus: the piece adds it |
| `note` | `string` | none | a sentence where nothing is compared; with a `compare` that has an answer the comparison stands there |
| `noteTone` | `danger` | none | the note says that something is wrong: "7 days late" is seen before it is read |
| `still` | `boolean` | `false` | never shows a difference and keeps no line free for it |
| `missing` | `string` | "Not known yet" | why there is no value: "Only the management sees this" |
| `loading` | `boolean` | `false` | the name stays, a placeholder stands for the number. For the first answer: while a known number is read again leave it out, and it stays |

```vue
<Figure size="lg" label="Left on the account" :value="left" :format="euro" note="Wages leave on 4 January." />
```

## Slots

| Slot | What |
|------|------|
| `note` | the note where a part of it leads on: "2 orders, the oldest 7 days late" is the link to them |

## Motion

The number changes in one frame, it never counts. The difference changes places with the line under it, which keeps its room, 1.5 s
long; several presses in a row are one difference. Nothing moves for a change by somebody else.

## Agent

Text in reading order: name, number, comparison. After the person's own change a `role="status"` says it once:
"Ledger: €19,468.96 (+€2,332.40)".

## Gotchas

- The difference shows for calls in `useSubmit`, `useUndo` and `useDrag`; a handler that changes something itself
  wraps it in `own()`. If nothing shows, that is missing.
- Reused for another record it takes the other number for a change: give it a `:key`.
- A read that failed is not "Not known yet": say it with `missing="The balance could not be read."`. A tile with Retry and
  the last known value is a [StatusTile](../StatusTile/StatusTile.md).
- One `lg` per page. A long amount gets smaller, never broken or cut: `lg` by its own width, `sm` and `md` by the nearest
  container, so give a narrow cell with one `container-type: inline-size`.
- While a call in `own()` runs (10 s at most), every number that changes on the page counts as the person's, also one that
  somebody else changed in that moment. Wrap the one call that changes it, not a long upload beside it.
- The line under the number is away while the difference stands there. What the person decides by does not belong into it but is
  the number itself: the first example leads with what is left after wages, and its line says how that comes about.
- A figure without a comparison, a period or a note is a number nobody can judge.
- Two or more that answer to one press are all said, one after the other: `still` on those that only follow.
