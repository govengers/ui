---
name: dates
tier: primitive
group: Modules
line: Days as text, so that no date slips by one in another time zone
intent: [date without time, plain date, local date, add days, start of month, end of quarter, week number, first day of week, format date range, timezone bug, off by one day]
uses: [format, now]
livewire: false
status: ready
laws: [teslers-law]
---

# dates

A due date, a birthday, the first day of a holiday: a day, not a moment. Here it is the text `2026-12-28`, in a
v-model, in an address and in a call. A `Date` is a moment, and the same moment is the day before in New York.
The file `ui/dates.ts`, on date-fns and Intl.

## When to use it

- Wherever a day is kept, counted or compared: `day < today()` is a comparison of texts and right.
- To write a day or a span in the language of the page.

## Use something else when

- A moment with a time, and "3 minutes ago": [format](format.md).
- What time it is now, ticking: [now](now.md).
- Asking a person for a day: [DateField](DateField/DateField.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `dates.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `dates.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | Answer |
|----------|--------|
| `today()` | today, by the clock of `now`. Where the page stays open over midnight: `dayOf(useNow().value)` |
| `dayOf(date)`, `dateOf(day)` | from a `Date` to the day where the browser stands, and back (noon) |
| `dayFrom(year, month, day)` | the day, or `undefined` for one that does not exist; months count from 1 |
| `isDay(value)` | whether it is the text of a day that exists |
| `plus(day, { days, weeks, months, years })` | `plus(day, { days: 14 })`, `plus(day, { months: -1 })`; the 31st of a shorter month is its last day |
| `daysBetween(from, to)` | how many days later; negative when it is earlier |
| `startOf(day, unit, first?)`, `endOf(...)` | the first and the last day of its `week`, `month`, `quarter` or `year` |
| `weekdayOf(day)`, `weekNumber(day)` | 1 for Monday to 7 for Sunday; the week by ISO 8601 |
| `firstWeekday(locale)` | the day a week begins with there |
| `formatDay(day, locale, options?)` | `28.12.2026`, `12/28/2026`; other forms by the options of `Intl.DateTimeFormat` |
| `formatDays({ from, to }, locale, month?)` | `December 2026` for a whole month (`Dec 2026` with `short`), `2026`, one day, else `1 – 14 Dec 2026` |
| `formatBetween({ from, to }, locale, options)` | the two days in another form, by the options of Intl: `Dec 1 – 14` |
| `dayShape(locale)` | how digits stand there: `{ order: 'dmy', separator: '.' }` |
| `monthNames(locale, form?)`, `weekdayNames(locale, form?, first?)` | the names, `long`, `short` or `narrow` |

```ts
const due = plus(invoice.date, { days: 30 })
const late = due < today()
const label = formatDays({ from: startOf(due, 'month'), to: endOf(due, 'month') }, locale.value) // January 2027
```

## Gotchas

- `new Date('2026-12-28')` is midnight in Greenwich. Every browser west of it shows the 27th. `dateOf` is noon where the
  browser stands.
- A server that keeps moments (`createdAt`) needs moments to filter by: `rangeToConditions` of `RangePicker` makes them.
- The years are those of the Gregorian calendar in every language, in `th-TH` and `fa-IR` too, where `Intl` alone writes 2569 and
  1405 for 2026: nobody could type that back into a field.
- The locale `en` counts as the United States: the week begins on Sunday, the month stands first and the clock has 12 hours.
  Elsewhere the whole application runs in a locale with its region, once: `createI18n({ locale: 'en-GB', fallbackLocale: 'en', messages })`
  finds the texts under `en`, and every piece writes 14 Jan, 14:30. One field in another order than the page has a `region`
  ([DateField](DateField/DateField.md), [Calendar](Calendar/Calendar.md)); the pickers for a range, a period and a time have none.
