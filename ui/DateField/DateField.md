---
name: DateField
tier: primitive
group: Input
line: A date typed the way people write it, or chosen in a calendar
intent: [date field, date input, due date, birthday, date picker input, type a date, natural date, deadline, next friday]
uses: [Button, Calendar, dates, Field, Icon, Input, listbox, now, Popover]
livewire: false
status: ready
laws: [postels-law, jakobs-law, hicks-law]
---

# DateField

A field for one day. It takes `28.12.`, `2812`, `28 dec`, `+14`, `tomorrow` and `next fri`, shows beside the text what
it understood, and writes the whole date when somebody leaves. The calendar opens by its button, never by itself.

## When to use it

- Every date in a form: an invoice, a deadline, a birthday, the start of a contract.
- With `blocked` where some days cannot be taken: closed months, holidays. The field says why.

## Use something else when

- The days are what people came for: [Calendar](../Calendar/Calendar.md) on the page itself.
- From one day to another for a list or a report: [RangePicker](../blocks/RangePicker/RangePicker.md).
- A month, a quarter or a year: [PeriodPicker](../blocks/PeriodPicker/PeriodPicker.md).
- A time of the day: [TimeField](../TimeField/TimeField.md), beside it for a day and a time.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `DateField.vue`, `typed.ts`, `parse.ts`, `TypedProblem.vue` | to use it: skip; to change it: read | the field, typing and taking, the words, the sentence |
| `ui/dates.md` | when days are counted or written | days as texts |

Do not load:

| Skip | Why |
|------|-----|
| `DateField.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `Day \| null` | `null` | v-model, `2026-12-28`. `null` while the field is empty or holds what cannot be taken |
| `name` | `string` | none | always set it in a form |
| `min`, `max` | `Day` | none | also decide which year is meant when none was typed |
| `after`, `before` | `Day` | none | the other end of a span: without a year the first day from `after` on, or the last one until `before`; `+14` counts from `after`, `-14` from `before`. They forbid nothing |
| `blocked` | `(day) => string \| undefined` | none | why a day cannot be taken, a whole sentence: "November is closed." |
| `marks` | `(day) => DayMark \| undefined` | none | what the calendar shows about a day |
| `choices` | `{ label, day }[]` | none | days one press away under the calendar: "In 30 days". Today needs none: an empty field opens on it |
| `calendar` | `boolean` | `true` | `false`: only typing, for a birthday |
| `weekNumbers`, `firstDay` | | | as in `Calendar` |
| `region` | `string` | the language | the country where the language does not say it: `de` in an English application writes 28.12.2026 and begins the week on Monday. The months keep the language of the page |
| `placeholder` | `string` | `mm/dd/yyyy` | the order of the parts in the language of the page |
| `disabled`, `readonly`, `size` | as `Input` | | `size` is `sm`, `md` or `lg` |

`plus` is that of [dates](../dates.md): `import { plus } from '@/ui/dates'`.

```vue
<Field label="Due" :error="errors.dueDate" required>
  <DateField v-model="invoice.dueDate" name="dueDate" :min="invoice.date" :choices="[{ label: 'In 30 days', day: plus(invoice.date, { days: 30 }) }]" />
</Field>
```

## What it takes

| Typed on 28.12.2026 | Means |
|---------------------|-------|
| `28.12.26`, `28.12.`, `2812`, `281226` | 28.12.2026; in American English `12/28`, `1228` |
| `5.1.` | 05.01.2027: without a year the nearest one, or the one between `min` and `max` |
| `3` | the 3rd of this month; of the nearest one where `min` or `max` rule this month out, of the next one from `after` on in a span |
| `28 dec`, `28. Dezember` | months in the language of the page and in English |
| `today`, `tomorrow`, `yesterday`, `t`; `heute`, `morgen`, `übermorgen`, `h`, `m` | German where the page is German, English everywhere |
| `fri`, `next fri`, `last fri` | the next one that comes, the last one that was; never today |
| `+14`, `-2w`, `+1m` | counted from today, or from the other end of a span (`after`, `before`): the due date of an invoice with `:after="invoice.date"` |
| `in 3 days`, `vor 2 Wochen` | counted from today |
| `12/29/26`, `5/4/87` | 29.12.2026 and 04.05.1987: at most twenty years ahead, and in the century `min` and `max` allow. A year less than two away is meant as written, also where `max` then refuses it; the other end of a span has no say in it |
| `eom`, `Monatsende` | the last day of this month |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `Day \| null` | somebody leaves the field, presses Enter, an arrow key or a day |
| `understood` | `Day \| null` | while they type: the day it would be, `null` when it is none or the typing is over. For a calendar beside the field |

## Slots

None.

## Exposes

`focus()`, `open()`: opens the calendar, not where there is none (`readonly`, `disabled`, `:calendar="false"`).

## Keys

| Keys | What |
|------|------|
| `ArrowUp`, `ArrowDown` | a day later, a day earlier, over the days that cannot be taken; from an empty field to today, or the nearest day there is |
| `PageUp`, `PageDown` | a month later, a month earlier |
| `Alt+ArrowDown` | opens the calendar, whose keys are those of [Calendar](../Calendar/Calendar.md) |
| `Enter` | takes what was typed, then sends the form |
| `Escape` | puts back what stood there before the typing or the arrow keys; the next one closes the dialog around it |

## Texts

`ui.dayUnknown`, `ui.notBefore`, `ui.notAfter`, `ui.yearInFull`, `ui.openCalendar`, `ui.chooseDay`, `ui.dateLetters`.

## Agent

Fill the text field by its `name` with `2026-12-28`: it is taken in every language. The button is `Open the calendar, Due`, with the label of its
Field.

## Gotchas

- What cannot be taken stays in the field, the value is `null`, and the reason stands under it after leaving. The form is not
  sent then: the reason is part of the browser's own check (`useRefusal` of [Field](../Field/Field.md)).
- "Last fri" and "3" can be read in more than one way. That is why the day it understood stands behind the text while
  somebody types, its month as a word. In a field under about 14rem there is no room for it. A screen reader hears it
  when the typing pauses.
- The first press selects the whole date, the next key replaces it; a second press sets the cursor.
- When another field moves `min` or `max` past the date, the `Field` says so at once; when it makes room for a date that was refused, that
  one becomes the value. A record that comes with such a date is not
  told off before the form is sent.
- The calendar opens under the field or above it. Where neither has room the page scrolls until it has; only on a screen lower than
  both together, a phone on its side, it lies over the field. Nobody scrolls in a month.
- A year of two figures that is beyond a limit says what to do: "Not after 12/28/2026. Write the year with four figures."
- A phone shows its number pad only where dates are written with points. Elsewhere the pad has no `/`, so it is the keyboard. An
  `inputmode="text"` on the field brings the letters everywhere, where people are to write "tomorrow".
- Points stand between day and month in every language: `1.3.` is the 1st of March, `1/3` the 3rd of January in American
  English.
- The value is a day, not a moment. See [dates](../dates.md) before you make a `Date` of it.
