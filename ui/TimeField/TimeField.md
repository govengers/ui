---
name: TimeField
tier: primitive
group: Input
line: A time of the day, typed the way people write it
intent: [time field, time input, time picker, clock time, start time, opening hours, hours and minutes, appointment time]
uses: [DateField, dates, Input]
livewire: false
status: ready
laws: [postels-law, jakobs-law]
---

# TimeField

A field for a time without a date. It takes `9`, `930`, `9.30`, `14:15` and `9 pm`, and writes `09:30` or `9:30 AM` as the
language of the page has it. The browser's own time field follows the language of the browser instead.

## When to use it

- The hours of a shift, an appointment, a reminder, a schedule.
- Beside a [DateField](../DateField/DateField.md) for a day and a time.

## Use something else when

- How long something takes: [NumberField](../NumberField/NumberField.md) with the unit `h` or `min`.
- Times that come back, every weekday at 09:30: [RecurrenceField](../blocks/RecurrenceField/RecurrenceField.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `TimeField.vue` | to use it: skip; to change it: read | the field |
| `ui/DateField/typed.ts`, `parse.ts` | only when changing it | typing and taking, shared with DateField |

Do not load:

| Skip | Why |
|------|-----|
| `TimeField.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| null` | `null` | v-model, `09:30`, 24 hours. `null` while the field is empty or holds no time |
| `name` | `string` | none | always set it in a form |
| `step` | `number` | `15` | whole minutes an arrow key adds or takes, to the next full step counted from midnight |
| `after` | `string` | none | the beginning of a span that ends here: `5` after `08:15` is 5 PM where a clock has twelve hours |
| `blocked` | `(time) => string \| undefined` | none | why a time cannot be taken: `We open at 9.` The arrow keys go over it |
| `placeholder`, `disabled`, `readonly`, `size` | as `Input` | | |

## Events

`update:modelValue` with `HH:mm` or `null`, when somebody leaves the field, presses Enter or an arrow key.

## Slots

None.

## Exposes

`focus()`.

## Keys

| Keys | What |
|------|------|
| `ArrowUp`, `ArrowDown` | later and earlier by `step`, over midnight and over what is `blocked`; from an empty field to nine, or the next time there is |
| `PageUp`, `PageDown` | an hour, the minutes stay |
| `Enter` | takes what was typed, then sends the form |
| `Escape` | puts back what stood there before the typing or the arrow keys |

## Texts

`ui.timeUnknown`.

## Agent

Fill it by its `name` with `09:30`: it is taken in every language.

## Gotchas

- It is a time on the clock, in no time zone. Say in the label whose clock it is when people sit in several.
- `9` is nine in the morning; for the evening it is `21` or `9 pm`. In the second field of a span give `after`, or a shift that is
  to end at 5 ends at five in the morning.
- The first press selects the whole time, the next key replaces it. A phone shows its number pad where the clock has 24 hours,
  its keyboard where somebody has to write `pm`.
- What is no time stays in the field and says so after leaving, as in `DateField`. An arrow key does not make one of it.
- `24:00` is midnight and becomes `00:00`. `24:30` is a time only in a language whose clock says it itself.
- It also reads what the language of the page writes itself: `오후 9:30`.
