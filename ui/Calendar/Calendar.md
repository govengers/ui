---
name: Calendar
tier: primitive
group: Input
line: One or two months to choose a day or a range from
intent: [calendar, date picker, month view, day picker, range calendar, week numbers, inline calendar, availability, booking calendar]
uses: [Button, Icon, dates, now]
livewire: false
status: ready
laws: [jakobs-law, fittss-law, millers-law]
---

# Calendar

The month as people know it from the wall. The arrows bring the next one from its side, the title opens
the months and the years for a day that is far away. A day can carry a mark, and a day that cannot be
chosen stays visible and says why.

## When to use it

- On the page itself, when the days matter as much as the choice: deliveries, leave, free places.
- With `mode="range"` for a first and a last day.

## Use something else when

- A date in a form: [DateField](../DateField/DateField.md), where typing is faster than pointing.
- Narrowing a list or a report by time: [RangePicker](../blocks/RangePicker/RangePicker.md).
- A month, a quarter or a year as a whole: [PeriodPicker](../blocks/PeriodPicker/PeriodPicker.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Calendar.vue`, `CalendarMonth.vue`, `CalendarMark.vue`, `CalendarYears.vue`, `calendar.ts` | to use it: skip; to change it: read | the choosing, one month, the dot, the months of a year, the grid |
| `ui/dates.md` | when days are counted or written | days as texts |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Calendar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `Day \| null` | `null` | v-model, the chosen day, `2026-12-28` |
| `mode` | `day \| range` | `day` | |
| `range` | `Partial<Days> \| null` | `null` | v-model:range with `mode="range"`: `{ from, to }`, both days are in it. A missing end is open |
| `months` | `1 \| 2` | `1` | side by side, under each other where there is no room |
| `month` | `Month` | the month of the choice, else today's | `2026-12`, the first month on the screen; v-model:month to load what its days need |
| `min`, `max` | `Day` | none | the first and the last day that can be chosen; the arrows end there |
| `blocked` | `(day) => string \| undefined` | none | why a day cannot be chosen: "November is closed" |
| `marks` | `(day) => DayMark \| undefined` | none | `{ label, tone? }`, tone `success`, `warning`, `danger` or `info`: a dot, and the words |
| `weekNumbers` | `boolean` | `false` | the ISO number before each week; set `firstDay` to 1 with it |
| `firstDay` | `1` to `7` | the region's | 1 is Monday |
| `region` | `string` | the language | the country where the language does not say it: `de` in an English application |
| `count` | `boolean` | `true` | with `mode="range"`: "12 days" under the days. `false` for a range that is measured in hours |
| `label` | `string` | "Calendar" | the accessible name: "Day of the delivery" |

```vue
<Calendar v-model="day" :marks="(day) => holidays[day] && { label: holidays[day] }" :blocked="(day) => (day < booksOpen ? 'This month is closed' : undefined)" />
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `Day` | a day was pressed |
| `update:range` | `Days` | the second end was pressed; the earlier day is `from` whatever came first |
| `begin` | `Day` | the first end was pressed |
| `cancel` | none | the first end was taken back, with `Escape` or `cancel()` |
| `update:month` | `Month` | another month is on the screen |

## Slots

None.

## Exposes

`focus()` puts the focus on the chosen day, else on today or the next day that can be chosen, whatever month was looked at last. `show('2026-12')` brings a month.
`cancel()` takes back the first end of a range, for a panel that opens anew.

## Keys

| Keys | What |
|------|------|
| Arrows | a day, a week |
| `Home`, `End` | the first and the last day of the week |
| `PageUp`, `PageDown` | a month back and forward, with `Shift` a year |
| `t` | today |
| `Enter`, `Space` | chooses |
| `Escape` | takes back the first end of a range, wherever in the calendar the focus is; in the months of a year goes back to the days |

## Motion

After a press on an arrow the month comes from its side (`.ui-turn`). With the keys it stands there at once,
because the eye follows the focus.

## Texts

`ui.calendar`, `ui.today`, `ui.week`, `ui.weekShort`, `ui.previousMonth`, `ui.nextMonth`, `ui.previousYear`, `ui.nextYear`,
`ui.earlierYears`, `ui.laterYears`, `ui.chooseMonth`,
`ui.chooseYear`, `ui.chooseLastDay`, `ui.notBefore`, `ui.notAfter`.

## Agent

A `role="grid"` per month. Every day is a button with `data-day="2026-12-28"` and its whole date as its name, with
the mark and the reason in it. A day that cannot be chosen has `aria-disabled` and takes no press.

## Gotchas

- Days are texts without a time. `new Date(day)` is midnight in Greenwich and a day earlier in America: use
  `dateOf(day)` of `ui/dates.ts`.
- `marks` and `blocked` run for every day on the screen with every change: look the answer up, do not
  compute it there.
- The line under the days is there as soon as there is a `min`, a `max`, `marks` or `blocked`, also while it is
  empty, so that nothing moves. At rest it says what the dots mean where all of them mean the same, else the limit; a finger
  points at nothing before it chooses. With `mode="range"` it counts: "12 days". While the second end is looked for, the range is paler, has a dashed
  frame at that end and says its days: "Dec 8 – 18, 2026, 11 days". Until the second press nothing is chosen. A focus on
  the days goes along with the pointer then, so `Enter` chooses the range that is shown.
- A range may have closed days in it. Whether they count, the page says. A first end that is closed while the second one is looked
  for is given up: the next press is a first end again.
- The days there are go from 1000-01-01 to 9999-12-31.
- It is as wide as seven controls and shrinks with its place. For the full width of a panel give it `width: 100%`.
- Six weeks always, so a panel around it never changes its height while months pass. Changing `months`, or a line under the days, does.
