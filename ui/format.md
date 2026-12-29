---
name: format
tier: primitive
group: Modules
line: Dates, relative times, numbers, money and file sizes in the app's language
intent: [currency, percent, duration, bytes, intl, format date, format number, relative time]
uses: [now]
livewire: false
status: ready
laws: [chunking, postels-law]
---

# format

The formatting helpers every page uses (D20, D34): `formatDateTime`, `formatDate`, `formatTime` ("9:06 AM" never breaks before AM),
`formatAge` (relative, "3 minutes ago"), `formatSpan` (durations), `formatBytes` (a third argument lends its unit:
`formatBytes(sent, locale, size)` is "0.6 MB" beside "3 MB"), `formatNumber`,
`formatCurrency`, `formatPercent`, and `phoneHref` for the link that calls a number. `Intl` for display with the app locale, `date-fns` for
parsing and arithmetic. A single file, `ui/format.ts`.

## When to use it

- Wherever a date, a duration, an amount or a size is shown or spoken.

## Use something else when

- A key figure: [StatusTile](StatusTile/StatusTile.md) formats a number itself.
- A period people choose: [RangePicker](blocks/RangePicker/RangePicker.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `format.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `format.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Gotchas

- `inSentence(text, locale)`: words that stood alone go on in a sentence, "This month" as "this month"; "A to Z" and "Q3 2026" stay.
- `aroundNumbers(text)`: a sentence in parts, every second one a record's number ("SO-4121", "2026-0118"). With `white-space: nowrap` on
  those no line ends inside a number. Toast, Activity and Spotlight do it with what they are given. Put no invisible sign into the
  number instead: whoever copies it copies the sign, and a search on the page does not find the number.
- Always pass the app locale; never format with a hard-coded one in a component.
- `formatAge` says "now" under a minute, never more than has passed (100 minutes are "1 hour ago"), from 24 hours on
  days by the calendar ("yesterday" is the day before, not 47 hours ago), from a week on the date. It changes only when its third argument does: on a page that stays open
  that is [`useNow()`](now.md), with the exact time one step away:
  `<time :datetime="iso" :title="formatDateTime(at, locale)">{{ formatAge(at, locale, minute) }}</time>`.
- `formatCurrency` takes `Intl.NumberFormatOptions` last; `{ signDisplay: 'exceptZero' }` signs a
  change in money (+€12.50); `style` and `currency` in them are ignored.
- `formatCountry(code, locale)` gives anything that is not a two-letter code back as it is; `Intl.DisplayNames`
  itself throws on it, and a throw in a render stops the page. `countryOptions(codes, locale, current)` are
  the matching Select options: a form asks for a country by name, never for its code in a text field.
