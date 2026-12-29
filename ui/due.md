---
name: due
tier: primitive
group: Modules
line: Until when something has to be done, in words, and whether it is late
intent: [due date, deadline, overdue, until when, late, remaining time]
uses: [format, now]
livewire: false
status: ready
laws: [cognitive-load]
---

# due

`dueIn(due, locale, now)` answers `{ text, state }`: "today", "in 18 minutes", "tomorrow, 10:00", "2 days
ago", "Jan 22" with the year once that is another one, and `ahead`, `soon` or `late`. A single file, `ui/due.ts`.

## When to use it

- A date by which somebody has to answer, pay, deliver or decide, in a row, on a card or in a sentence.

## Use something else when

- Something that has happened: `formatAge` of [format](format.md).
- A time that runs while one watches: `useNow('second')` of [now](now.md) with `formatSpan`.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `due.ts` | to change it | the rules |

Do not load:

| Skip | Why |
|------|-----|
| `due.test.ts` | tests are not copied and not needed to use it |

## dueIn

| Argument | What |
|----------|------|
| `due` | a date, `2027-01-15`, or an ISO time. What is none, as `2027-02-29`, is answered as it was written, never late |
| `locale` | the language of the page |
| `at` | the moment to count from; pass `useNow().value`, so that it goes on while the page stays open |

| `state` | When |
|---------|------|
| `ahead` | there is time |
| `soon` | a date: today. A time: within the hour |
| `late` | a date: its day is over. A time: it has passed |

```ts
const now = useNow()
const until = computed(() => dueIn(order.due, locale.value, now.value))
// t('ui.due', { when: until.value.text }) says "due in 3 days"
```

## doneAt

`doneAt(at, locale, now)` is the other direction: when something was done, "14:20" today, "16 Dec, 14:20" on another
day, with the year once that is another one. For a line that has to stay short: "Approved by Ruth
Zellmer, 14:20". With `true` as its last argument another day stands without the time: "since 16 Dec".

## Texts

`ui.due`, "due {when}", for the piece that shows it; `due.ts` itself says none.

## Gotchas

- A date is a day of the reader, not midnight in UTC: hand it over as `2027-01-15`, not as `2027-01-15T00:00:00Z`.
- Late is red and `soon` is not: today is the normal case for somebody who works by the day.
- A German text of this year ends in a full stop, "20. Jan.": where your message has one behind `{when}`, take one of the two away.
- Do not say it twice: "Overdue" beside "2 days ago" is the same fact.
