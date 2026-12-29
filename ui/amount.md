---
name: amount
tier: primitive
group: Modules
line: Numbers read the way people write them, "1.234,5", "1234.5" or "45+44,25", as exact whole units
intent: [parse number, parse amount, locale number, decimal comma, cents, minor units, currency digits, paste from spreadsheet, calculator]
uses: [Field]
livewire: false
status: ready
laws: [postels-law]
---

# amount

Reads a written number in any language into a whole number of its smallest unit, and writes one back. A
single file, `ui/amount.ts`. [MoneyInput](MoneyInput/MoneyInput.md) and
[NumberField](NumberField/NumberField.md) stand on it.

## When to use it

- Cells pasted from a spreadsheet, a bank file, a filter for amounts typed as text.
- A field of your own for a number.

## Use something else when

- A field for money or a quantity: [MoneyInput](MoneyInput/MoneyInput.md), [NumberField](NumberField/NumberField.md).
- Numbers that are only shown: [format](format.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `amount.ts` | to change what is understood | the rules, with an example each |

Do not load:

| Skip | Why |
|------|-----|
| `amount.test.ts` | what is understood in six languages; read it when you change a rule |

## Functions

| Function | What |
|----------|------|
| `parseAmount(text, locale, digits = 2, up?)` | whole units of the last decimal: `parseAmount('1.234,5', 'de')` is 123450. `up`: 12.001 is 13, for what comes whole. `null` for an empty text, `undefined` for what is no number, also for a currency alone |
| `formatAmount(units, locale, digits = 2, plain?, least?)` | the way back: `1,234.50`; `plain` without marks between thousands; `least` decimals that always stand there, all by default |
| `currencyDigits(currency)` | decimals of a currency: 2 for EUR, 0 for JPY |
| `isForeign(text, currency)` | whether the text names another currency: `$120` where euros are counted |
| `currenciesIn(text)` | the signs and codes it names. For a quantity any is one too many: `parseAmount` takes `MIN` in "15 MIN" for a currency |
| `isSum(text)` | whether the text was worked out: `45+44,25` |
| `useTypedAmount(options)` | the text of a field that holds a number: as typed while somebody types, written out else |

## How it reads

- With both marks the last one is the decimal mark: `1.234,50` and `1,234.50` mean the same everywhere.
- With one mark the language decides, unless it cannot be thousands: `1234.5` in German is 1.234,50,
  `1.234` is 1.234,00.
- `120,-` and `120.--` are 120.00: the dash stands for the zeros. `12€50` is 12.50, and `1.234€50` is
  1,234.50 in every language.
- Full-width signs and Arabic figures are read, 0 to 9 are written. The Arabic marks say which is which in
  every language: `١٬٠٠٠` is a thousand on a German page, too.
- Spaces, apostrophes, currencies and invisible characters of copied cells are no matter.
- Plus, minus, times, divided by, brackets, and a percentage of what stands before it: `2380-2%`. Brackets around
  one number are less than nothing to a bookkeeper: `(47.60)` is -47.60, and `100+(47.60)` is refused.
- A date (`28.12.2026`, `2026-12-28`, `28-12-26`; a sum that looks like one is written with spaces, `2000 - 5 - 10`), a time, thousands in the wrong places, two values at once
  (a tab, a line, two spaces or a currency between them): `undefined`. It never guesses.
- Rounded half up on the written digits: `1.005` is 1.01.

## Gotchas

- Keep amounts in whole units through the whole program; divide only to show them.
- `undefined` and `null` are two answers: "not a number" must be said, "nothing" may be fine.
