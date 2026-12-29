---
name: RecurrenceField
tier: block
group: Input
line: When something comes back, as a sentence with its next dates
intent: [recurring, repeat, schedule, cron, every weekday, every month, last friday, recurring invoice, rrule]
uses: [Button, DateField, dates, Field, Icon, now, NumberField, Select, TimeField]
livewire: false
status: ready
laws: [teslers-law, doherty-threshold]
---

# RecurrenceField

A few fields that read as a sentence down their labels, "every 2 weeks, on Tuesday and Friday, at 06:30", then the sentence they
make and the next dates. A rule is easily set and means something else; the dates show it before it is saved.

## When to use it

- When an agent or a job runs, a report goes out, the plants are watered.
- What comes back on whole days, with `:times="false"`: invoices, stock counts, reminders.
- `RuleDates` alone, or `recurrenceText()`, where a rule is only read: a table of schedules, the head of a task.

## Use something else when

- It happens once: [DateField](../../DateField/DateField.md), with a [TimeField](../../TimeField/TimeField.md) beside it.
- A month or a quarter to look at: [PeriodPicker](../PeriodPicker/PeriodPicker.md).
- The runs of many schedules on one time axis: [Lanes](../Lanes/Lanes.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `RecurrenceField.vue`, `recurrence.ts`, `words.ts` | to use it: skim `recurrence.ts`; to change it: read | the fields, the rule and its dates, the sentence |
| `WeekdayToggles.vue`, `MonthDays.vue`, `RuleTimes.vue`, `RuleDates.vue` | to change one of them | its parts |

Do not load:

| Skip | Why |
|------|-----|
| `RecurrenceField.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `Recurrence` | required | v-model. A new one: `ruleFor('week', today(), ['09:00'])` |
| `units` | `Unit[]` | all four | `day`, `week`, `month`, `year`; `week` brings "weekday, Monday to Friday" along |
| `times` | `boolean` | `true` | `false` for something that belongs to a whole day |
| `span` | `boolean` | `false` | asks for the first day, and whether it ends on a day or after so many times |
| `off` | `boolean` | `false` | switched off: the dates are struck out. The Switch is the page's |
| `next` | `number` | `3` | how many of the next days are shown, each with all its times; 0 for none. A rule that ends shows its last date as well |
| `zone` | `string` | the browser's | where it runs, `Europe/Berlin`: that clock stands beside the times and says what is over |
| `firstDay` | `1` to `7` | the language's | where a week begins, 1 is Monday |
| `disabled` | `boolean` | `false` | |

`RuleDates` takes `rule`, `count` (3), `off` and `zone`.

## A rule

```ts
{ every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] }                       // Every weekday at 09:30
{ every: 'month', days: [15, 31], times: [] }                                    // On the 15th and the last day of every month
{ every: 'month', interval: 3, days: [{ nth: -1, weekday: 5 }], times: [], from: '2027-01-01' }  // Every 3 months on the last Friday
{ every: 'year', month: 12, days: [31], times: [], until: '2030-12-31' }         // Every year on December 31, until 12/31/2030
```

| Function | Answer |
|----------|--------|
| `nextDates(rule, { day, time }, n)` | the next `n` as `{ day, time? }`, after that moment; whole days from that day on |
| `allDates(rule, today)` | every time of a rule that ends, from its first day on; undefined for one that goes on, or has more than 10,000. For a sum, a last invoice |
| `isSkipped({ day, time }, zone)` | whether the clocks there jump over that time |
| `recurrenceText(rule, t, locale, { today, off })` | the sentence; empty while a day is missing. Always give `today`, or a rule that begins in April reads as if it held now |
| `ruleFor(unit, day, times)` | a new rule that falls on that day |
| `isComplete(rule)` | whether it has the day it needs |

## Events

`update:modelValue` with a new rule at every change; what it does not say is not in it. A form with no day, without a time where
`times` are asked for, or without a first or last day that is needed is not sent. While such a day is missing, cannot be read or lies
beyond the other one, no first or last day is emitted: the rule outside keeps the ones it had, so nothing goes on for ever because of a slip.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| default | | what follows from the rule: a sum, a last invoice. It stands under the dates, and only while nothing is missing: the rule outside is still the one before |

## Keys

`Space` on a weekday turns it on and off, `Tab` goes to the next one. The keys of the other fields are those of
[Select](../../Select/Select.md), [TimeField](../../TimeField/TimeField.md) and [DateField](../../DateField/DateField.md).
"Add a time" puts the focus into the new field, removing one into the field before it.

## Motion

When a rule is switched off, a line is drawn through its dates ([motion](../../tokens.md)). Nothing else moves.

## Texts

All that begin with `ui.rule`, for the fields and for the sentence, and `ui.never`. While something is
missing or refused, `ui.ruleOpenDay`, `ui.ruleOpenTime`, `ui.ruleOpenNumber` or `ui.ruleOpenDates` says what stands in the way of the dates.

## Agent

The fields are named `interval`, `every`, `days` (checkboxes with 1 to 7), `day-1`, `weekday-1`, `month`, `time-1`, `from`, `ends`, `until` and
`count`. The sentence is a live region, and the next date after it: read them after a change to see what the rule means now.

## Gotchas

- "Every weekday" has no days and no distance to choose; "week" has them, and begins with the days there were.
- 31 is the last day of every month. The 29th and the 30th fall on the last day of a month that is shorter; the field says so.
- An interval of 2 or more, and a number of times, need a first day to count from: the field sets `from` to today when there is none,
  and takes that one away again when nothing is counted. A first day that was given stays until somebody empties it.
- Weeks at a distance begin on `firstDay`, which the field writes into the rule when it gets its distance, where it is not Monday: every
  second week, Sunday and Monday are together in America and eight days apart in Germany. A rule without it means Monday, also when an
  American changes its time; the weekdays then stand in the order of the rule. Give it to the server (WKST in RFC 5545). From every
  second week to every week and back it is the same day again.
- Times are what the clock on the wall shows. The server decides in which time zone, and what happens at 02:30 in the night in which
  that time does not exist: the date says "the clocks skip this time", not what follows from it. Store the zone beside the rule and
  give it as `zone`.
- What a field refuses is no part of the rule: with 120 in "Every" or an end before the beginning the v-model keeps the last rule that was
  right, the sentence, the dates and the slot go, and the form is not sent.
- An `until` before the first day is said at the field, also when `from` was changed after it. The same time twice is one time; the
  second field says so.
- The labels stand beside the fields, in a column of 4.5rem (`--ui-field-label`), and above them on a phone. It takes up to 32rem.
- `count` counts every time, not every day: 12 times at two times a day are six days.
- Single dates that were moved or left out are the application's: take them out of what `nextDates` answers.
