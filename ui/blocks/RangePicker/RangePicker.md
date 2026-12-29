---
name: RangePicker
tier: block
group: Input
line: From one day to another: a quick choice, typed or in a calendar
intent: [date range, period, time filter, last 7 days, this month, time range, range picker, quick ranges, from to, created between, compare with previous period]
uses: [address, Button, Calendar, DateField, dates, Field, FilterBar, Icon, listbox, media, now, Popover, RadioGroup, SegmentedControl, Sheet, TimeField]
livewire: false
status: ready
laws: [choice-overload, hicks-law, jakobs-law, parkinsons-law]
---

# RangePicker

A button that says the range ("This month", "Dec 1 – 14, 2026", "Until 06/30/2026"). It opens the quick choices, each with the
days it means, two fields to type into and the calendar, two months wide where there is room; on a phone a Sheet, because all
of it is higher than the screen. A
quick choice applies at once, a range in the calendar with its second press, a typed day when somebody leaves the field.

## When to use it

- Narrowing a list by time: created, due, paid. The page adds `rangeToConditions(field, range)` to its filter.
- The time a report is about, with `required`, `steps` and a `comparison`.
- With `syncQuery` the range stands in the address, so a link brings it back.

## Use something else when

- One date in a form: [DateField](../../DateField/DateField.md).
- A period of the books, with months that are closed: [PeriodPicker](../PeriodPicker/PeriodPicker.md).
- Days to choose on the page itself, leave or a booking: [Calendar](../../Calendar/Calendar.md) with `mode="range"`.
- Narrowing by status, owner or tag: [FacetFilter](../FacetFilter/FacetFilter.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `RangePicker.vue`, `RangePanel.vue`, `range.ts` | to use it: skim `range.ts`; to change it: read | the button, the panel, what a range is |
| the cards of `Calendar`, `DateField` | to change the panel | their props |
| `@/api/runtime` | when wiring it | `RelativeTime` |

Do not load:

| Skip | Why |
|------|-----|
| `RangePicker.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `TimeRange` | required | v-model. Start a list with `{ ...anyTime }`, a report with `calendarRange('thisMonth')` |
| `label` | `string` | none | what the time is of: "Created". It stands in the button and names it |
| `presets` | `RangePreset[]` | `dayPresets` | names below, `-15m`, or `{ key, label, range }`; eight at most |
| `granularity` | `day \| minute` | `day` | `minute` adds a time to each side, says whose clock it is, and takes `logPresets` |
| `required` | `boolean` | `false` | always a range with both ends: no "Any time", no cross. One end alone changes nothing until the other is there |
| `steps` | `boolean` | `false` | an arrow on each side: the month before, the seven days before. They stand still while the name changes |
| `comparison` | `none \| previous \| year` | not offered | v-model:comparison: what the range is compared with |
| `min`, `max` | `Day` | none | the first and the last day. A quick choice, a range from the address and a named one in the v-model are cut to them and keep their name: with `max` today "This month" ends today, and tomorrow it has a day more. What has no day between them is not offered. A step with an arrow and the range it is compared with stay whole months. With a `min` from today on, the calendar begins with this month |
| `firstDay` | `1` to `7` | the language's | 1 is Monday; also where "this week" begins |
| `syncQuery` | `boolean \| string` | `false` | reads and writes `?t=`; a text is another name for it: two pickers in one list |

## A range

`{ from, to, calendar? }`. A side is a day (`2026-12-28`, it belongs to the range), a moment (RFC 3339), livewire's
`{ relative: '-7d' }`, or `''` for open. `calendar` is its name, and the days follow it: `today`, `yesterday`, `thisWeek`,
`lastWeek`, `last7Days`, `last30Days`, `thisMonth`, `lastMonth`, `thisQuarter`, `lastQuarter`, `thisYear`, `lastYear`, `last12Months`.

| From `range.ts` | Answer |
|-----------------|--------|
| `rangeToConditions(field, range)` | `field >= from` and `field < to`, a day taken whole; an open side has none. For a column with moments |
| `rangeToDays(range)` | `{ from?, to? }` as days, for a column of dates, a chart, rows in the browser |
| `anyTime`, `isAnyTime(range)` | no range |
| `calendarRange('thisMonth')`, `relativeRange('-7d')` | a range to start with |
| `shiftRange(range, -1)`, `comparedRange(range, comparison)` | the one before, the one it is compared with; undefined for an open range |
| `clipRange(range, min, max)` | what of it lies between two days, under its name; undefined when nothing does. One that moves is kept while it touches them |
| `labelOf(range, t, locale)` | its name, for a heading or an export |
| `toQuery(range)`, `fromQuery(text)` | its text in an address: `thisMonth`, `2026-12-01..2026-12-14`, `..2026-06-30`, `-7d`; it reads `any`, too |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `TimeRange` | chosen, typed, cleared, stepped, `?t=` changed, or the days of a name moved on after midnight |
| `update:comparison` | `Comparison` | another comparison |

## Slots

None.

## Exposes

`open()`: opens the picker (a demo, a keyboard shortcut).

## Keys

| Keys | What |
|------|------|
| `ArrowUp`, `ArrowDown`, `Home`, `End` | between the quick choices; `Enter` takes one |
| `Tab` | to the fields, whose keys are those of [DateField](../../DateField/DateField.md), then to the calendar |
| `Enter` in a field | takes it and goes to the next field; in the last one it closes, or asks for the end that is missing |
| `Escape` | takes back what was just typed, or the first end of a range, then closes; the focus returns to the button |

## With livewire

```ts
const range = ref<TimeRange>({ ...anyTime })
const filter = computed(() => ({ where: { and: rangeToConditions('createdAt', range.value) } }))
```

A relative side stays relative on the wire: the server reads again on its own clock, so "last 15 minutes" keeps moving.

## Texts

`ui.timeRange`, `ui.anyTime`, `ui.today`, `ui.yesterday`, `ui.thisWeek`, `ui.lastWeek`, `ui.thisMonth`, `ui.lastMonth`, `ui.thisQuarter`,
`ui.lastQuarter`, `ui.thisYear`, `ui.lastYear`, `ui.last12Months`, `ui.lastMinutes`, `ui.lastHours`, `ui.lastDays`, `ui.lastWeeks`, `ui.agoMinutes`,
`ui.agoHours`, `ui.agoDays`, `ui.agoWeeks`, `ui.fromTime`, `ui.untilTime`, `ui.quickChoices`, `ui.compareWith`, `ui.compareNone`,
`ui.comparePrevious`, `ui.compareYear`, `ui.comparedWith`, `ui.versus`, `ui.timeBefore`, `ui.timeAfter`, `ui.now`, `ui.timeSkipped`.

## Agent

The button's name is "Created: This month". The choices are options with `data-range="lastMonth"`, the fields are named `from`
and `to` and take `2026-12-28`. An agent can set the v-model or `?t=2026-12-01..2026-12-14` instead.

## Gotchas

- In a [FilterBar](../../FilterBar/FilterBar.md) it needs nothing: where the bar is narrow the range is a row of its sheet and a
  chip under the search, and "Clear all" takes it away with the filters.
- "This month" ends with the month, so what is due on the 31st is in it. For what has happened so far take `last30Days`.
- A day means the day where the browser stands. `rangeToConditions` makes the moments of it, also on the days the clocks
  change; do not add `T00:00:00Z` yourself.
- The upper condition is `lt`, not `lte`: what happened at midnight belongs to one day only.
- With `syncQuery` the address wins on load, and one without a `t` means the v-model the page began with. Where that is not any
  time, any time is `?t=any`. A `required` report takes no link with one end.
- "Last hour" has no upper condition, like every range that moves: what a server has stamped a moment ahead is not lost. In a
  column that also has times to come (due, planned) add `lt` now, or offer days.
- A first day after the last one, or a last day before the first one, begins a new range: the other end is open, and is typed next.
- What cannot be read as a day stays in its field and says so; the range stays as it was.
- With `granularity="minute"` other days keep the times of a range that stands still; one that moves gives way to whole days. "now" in the
  second field is an end that goes on. A time the clocks jump over in the night summer begins is refused where it is typed; kept
  from another day it is an hour later. On one day a beginning after the end opens the end to midnight, and the other way round.
- A date typed without a year belongs to the other end: from 1 March 2026 until "15.4." is April 2026. Without another end the
  beginning is the last one that was, or with a `min` the nearest one. The calendar shows it while somebody types.
