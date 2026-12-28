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
| `next` | `number` | `3` | how many dates are shown; 0 for none |
| `firstDay` | `1` to `7` | the language's | where a week begins, 1 is Monday |
| `disabled` | `boolean` | `false` | |

`RuleDates` takes `rule`, `count` (3) and `off`.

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
| `recurrenceText(rule, t, locale, { today, off })` | the sentence; empty while a day is missing |
| `ruleFor(unit, day, times)` | a new rule that falls on that day |
| `isComplete(rule)` | whether it has the day it needs |

## Events

`update:modelValue` with a new rule at every change; what it does not say is not in it. A form with no day, or without a time where
`times` are asked for, is not sent.

## Slots

None.

## Keys

`Space` on a weekday turns it on and off, `Tab` goes to the next one. The keys of the other fields are those of
[Select](../../Select/Select.md), [TimeField](../../TimeField/TimeField.md) and [DateField](../../DateField/DateField.md).
"Another time" puts the focus into the new field, removing one into the field before it.

## Motion

When a rule is switched off, a line is drawn through its dates ([motion](../../tokens.md)). Nothing else moves.

## Texts

`ui.ruleEvery` to `ui.ruleNone` for the fields, `ui.ruleDay` to `ui.ruleOff` for the sentence, `ui.never`.

## Agent

The fields are named `interval`, `every`, `days` (checkboxes with 1 to 7), `day-1`, `weekday-1`, `month`, `time-1`, `from`, `ends`, `until` and
`count`. The sentence is a live region: read it after a change to see what the rule means now.

## Gotchas

- 31 is the last day of every month. The 29th and the 30th fall on the last day of a month that is shorter; the field says so.
- An interval of 2 or more, and a number of times, need a first day to count from: the field sets `from` to today when there is none.
- Times are what the clock on the wall shows. The server decides in which time zone, and what happens at 02:30 in the night in which
  that time does not exist; store the zone beside the rule.
- An `until` before the first day is said at the field, also when `from` was changed after it. The same time twice is one time; the
  second field says so.
- The labels stand beside the fields, in a column of 4.5rem (`--ui-field-label`), and above them on a phone. It takes up to 32rem.
- `count` counts every time, not every day: 12 times at two times a day are six days.
- Single dates that were moved or left out are the application's: take them out of what `nextDates` answers.
