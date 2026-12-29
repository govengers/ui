---
name: PeriodPicker
tier: block
group: Input
line: A month, a quarter or a year of the books, with the closed ones on a ground of their own
intent: [accounting period, month picker, quarter picker, year picker, fiscal year, previous month, next month, closed month, billing month, reporting period]
uses: [Button, dates, Field, Icon, now, Popover, SegmentedControl]
livewire: false
status: ready
laws: [jakobs-law, law-of-common-region]
---

# PeriodPicker

A button that says the period, an arrow on each side for the one before and after, and a panel with the year: twelve months, the
quarters at the ends of their rows, the whole year below. A closed period lies on a quiet ground, one that waits for somebody a
dot, and the line under the year says what it is: "Filed on 09.11.2026". The arrows stand still while the name changes.

## When to use it

- A page about one period: a tax return, a pay run, an invoice run, the sheet of an account.
- A report by month, quarter or year, with the period it is compared with.
- Budgets and targets of a year that begins in another month than January.

## Use something else when

- A time from one day to another, "last 30 days", a filter over a list: [RangePicker](../RangePicker/RangePicker.md). So is
  "year to date", which ends today and is no period of the books: a preset there.
- One day: [DateField](../../DateField/DateField.md), or [Calendar](../../Calendar/Calendar.md) on the page itself.
- The day, week or month view of the same page: [SegmentedControl](../../SegmentedControl/SegmentedControl.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `PeriodPicker.vue`, `PeriodPanel.vue`, `period.ts` | to use it: skim `period.ts`; to change it: read | the button, the panel, what a period is |

Do not load:

| Skip | Why |
|------|-----|
| `PeriodPicker.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `Period` | required | v-model. `2026-11`, `2026-Q4` or `2026` |
| `kinds` | `PeriodKind[]` | all three | what can be chosen: `month`, `quarter`, `year`. Years alone stand twelve on a page |
| `marks` | `(period) => { label, closed?, tone? } \| undefined` | none | `closed` lies on a quiet ground that is named beside the year, else a dot in the `tone`. A closed period can still be chosen |
| `min`, `max` | `Period` | none | the first and the last one there is, of any kind. A quarter that has begun counts as reached |
| `comparison` | `none \| previous \| year` | not offered | v-model:comparison: what the period is compared with. What begins before `min` cannot be chosen; where it was chosen before, the panel and the name of the button say why nothing is compared |
| `yearStarts` | `1` to `12` | `1` | the month a year of the books begins in |
| `label` | `string` | "Period" | what the period is of, in the name of the button |

## A period

A text, so it goes into an address, a column and a key as it is: `/vat/2026-11`. From `period.ts`:

| Function | Answer |
|----------|--------|
| `daysOf(period, starts?)` | `{ from, to }`, its first and last day; both belong to it |
| `periodOf(day, kind, starts?)` | the period a day falls in; the current one is `periodOf(today(), 'month')` |
| `shiftPeriod(period, -1)` | the one before |
| `comparedPeriod(period, comparison, { min, starts })` | the one it is compared with; undefined where that begins before `min`, as in the picker |
| `labelOf(period, t, locale, { starts, short })` | "November 2026", "Q4 2026", "2026/27" |
| `kindOf(period)`, `monthsOf(year, starts?)` | `month`, `quarter` or `year`; the twelve months of a year |
| `isPeriod(value)` | whether a text from an address is one |

```vue
<PeriodPicker :model-value="month" :kinds="['month']" :marks="stateOf" @update:model-value="router.push(`/vat/${$event}`)" />
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `Period` | chosen in the panel, or a step with an arrow |
| `update:comparison` | `Comparison` | another comparison |

## Slots

None.

## Exposes

`step(-1)`, `step(1)`: one period back or on, as far as `min` and `max` allow, for the keys of the page. `open()`: opens the panel.

```ts
useShortcuts(t('vat.title'), () => [{ keys: 'shift+arrowleft', label: t('ui.previousMonth'), run: () => picker.value?.step(-1) }])
```

Not Alt with an arrow: in browsers on Windows and Linux that is Back and Forward.

## Keys

In the panel, which opens with the focus on the chosen period:

| Keys | What |
|------|------|
| Arrows | to the period beside, above or below; over the edge into the year before or after |
| `Home`, `End` | the ends of the row; at its end stands the quarter |
| `PageUp`, `PageDown` | the same period a year earlier or later; with years alone twelve years |
| `Enter`, `Space` | chooses and closes |
| `Escape` | closes; the focus returns to the button |

## Motion

After an arrow the new name, and in the panel the new year, comes in from its side ([motion](../../tokens.md)). With the keys nothing moves.

## Texts

`ui.period`, `ui.choosePeriod`, `ui.quarterOf`, `ui.wholeYear`, `ui.previousMonth`, `ui.nextMonth`, `ui.previousYear`, `ui.nextYear`,
`ui.previousQuarter`, `ui.nextQuarter`, `ui.earlierYears`, `ui.laterYears`, `ui.notBefore`, `ui.notAfter`, `ui.compareWith`, `ui.compareNone`, `ui.compareMissing`,
`ui.comparedWith`, `ui.versus`, `ui.periodClosed`.

## Agent

The button is named "Period: November 2026, Filed on 09.11.2026, Closed". Each cell has its period in `data-period="2026-11"`, and
`aria-pressed` on the chosen one. An agent can set the v-model instead.

## Gotchas

- With `yearStarts` a year has the name of the year it begins in: `2026` is April 2026 to March 2027 and reads "2026/27". Give
  the same number to `daysOf` and `periodOf`. A month keeps its own year: `2027-02`.
- `marks` is asked for quarters and years, too. Answer `undefined` for a kind that has none. The line under the year puts the
  name in front: "Oct 2026 Filed on 09.11.2026".
- A period that is not over is smaller than the whole one before it. Say until when the figure counts.
- A quarter or a year in which `min` lies can be chosen and has less in it than its name says: its name and the line under the years
  say "Not before May 2024", and the months before that are not shown as part of it.
- The ground tells, and the lock where another ground lies over it: on the chosen one, on the months of a chosen quarter. They do not forbid: closed months are opened to be read. What cannot be changed in them, the page says.
- On paper it is the name of the period: no arrows, no box.
