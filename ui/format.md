---
name: format
tier: primitive
group: Modules
line: Dates, relative times, numbers, money and file sizes in the app's language
intent: [currency, percent, duration, bytes, intl, format date, format number, relative time]
uses: []
livewire: false
status: ready
laws: [chunking, postels-law]
---

# format

The formatting helpers every page uses (D20, D34): `formatDateTime`, `formatDate`, `formatTime`,
`formatAge` (relative, "3 minutes ago"), `formatSpan` (durations), `formatBytes`, `formatNumber`,
`formatCurrency`, `formatPercent`. `Intl` for display with the app locale, `date-fns` for
parsing and arithmetic. A single file, `ui/format.ts`; `ui-copy` copies the file.

## When to use it

- Wherever a date, a duration, an amount or a size is shown or spoken.

## Use something else when

- A key figure: [StatusTile](blocks/StatusTile/StatusTile.md) formats a number itself.
- A period people choose: [RangePicker](blocks/RangePicker/RangePicker.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `base.css`, `format.ts`, `messages.ts`, `theme.ts`, `tokens.css` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `format.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Gotchas

- Always pass the app locale; never format with a hard-coded one in a component.
- `formatAge` takes `now` as a parameter so tests and clock-driven views stay deterministic.
- `formatCurrency` takes `Intl.NumberFormatOptions` last; `{ signDisplay: 'exceptZero' }` signs a
  change in money (+€12.50); `style` and `currency` in them are ignored.
- `formatCountry(code, locale)` gives anything that is not a two-letter code back as it is; `Intl.DisplayNames`
  itself throws on it, and a throw in a render stops the page. `countryOptions(codes, locale, current)` are
  the matching Select options: a form asks for a country by name, never for its code in a text field.
