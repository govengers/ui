---
name: MoneyInput
tier: primitive
group: Input
line: An amount of money in whole cents, typed the way people write it, small sums included
intent: [money, amount, price, currency, cents, invoice amount, budget, payment, decimal input, calculator field]
uses: [amount, Field, Input]
livewire: false
status: ready
laws: [postels-law, teslers-law]
---

# MoneyInput

An amount of money. The value is a whole number of cents (123450 for 1,234.50), so sums are exact. It
reads what people type and paste, works small sums out, and writes the result the way the page writes
amounts when they leave. Only typing changes it: no wheel, no arrows.

## When to use it

- Every amount somebody enters: prices, payments, budgets, spending limits.

## Use something else when

- A quantity, hours, a percentage: [NumberField](../NumberField/NumberField.md).
- An amount that is only shown: `formatCurrency` of [format](../format.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `MoneyInput.vue` | to use it: skim; to change it: read | the behaviour |
| the card of `amount` | to read or write amounts elsewhere (a pasted table) | the same rules without the field |
| the cards of `Input`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `MoneyInput.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `number \| null` | `null` | in the smallest unit: cents, yen. `null` while nothing stands there, or nothing that is an amount |
| `currency` | `string` | `EUR` | ISO 4217; gives the decimals (JPY has none) and stands behind the amount |
| `digits` | `number` | those of the currency | more decimals for the price of a screw: with 4, 125 is 0.0125 |
| `min`, `max` | `number` | none | in the unit of the value. An amount beyond stays and is refused with the limit |
| `rest` | `number \| null` | none | what is left to settle: a button in the field takes it, as long as the field holds something else |
| `restLabel` | `string` | `Rest` | the word on that button: "In full"; "Only" where it takes some of the amount back |
| `hideCurrency` | `boolean` | `false` | the currency stands in the head of the column |
| `align` | `start \| end` | `end` | where the amount stands: at the end, so that amounts stand under each other, or at the start for a single one among fields of words |
| `size` | `sm \| md \| lg` | `md` | the height of the Button of that size |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `placeholder`, `disabled`, `readonly` | native | | passed through |

```vue
<Field label="Paid" :error="errors.paid" required><MoneyInput v-model="paid" name="paid" :max="invoice.open" :rest="left" /></Field>
```

## What it reads

| Typed | In German | In English |
|-------|-----------|------------|
| `1.234,5` | 1.234,50 | 1,234.50 |
| `1234.5` | 1.234,50 | 1,234.50 |
| `1.234` | 1.234,00 | 1.23 |
| `1.000` | 1.000,00 | 1.00 |
| `45+44,25` | 89,25 | 89.25 |
| `2380-2%` | 2.332,40 | 2,332.40 |
| `120,-`, `120.--` | 120,00 | 120.00 |
| `(120)`, `120-`, `-120` | -120,00 | -120.00 |
| `28.12.2026`, `12 34` | refused | refused |
| `12€50` | 12,50 | 12.50 |
| `$120` in a field for euros | refused | refused |
| two cells of a spreadsheet, `45  2.50`, `€1 €125` | refused | refused |
| `100+(47.60)`: plus, or less than nothing? | refused | refused |
| `€` alone | refused | refused |

What cannot be read stays as it was typed, is refused with an example (another currency with "Write the
amount in EUR."), and the value is `null`: nobody guesses with money. While a sum is typed, or an amount
with more decimals than the currency has, what it comes to stands behind it: `45+44.25 = 89.25 EUR`. Whoever
means a thousand by `1.234` or `1.000` sees `= 1.23` or `= 1.00` at once, and the Field says "Read as
1.00 EUR, not as 1,000.00 EUR." when they leave. With `digits` 3 or more, `1,250` shows
`= 1,250.0000`: there it could have been 1.25.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `number \| null` | with every keystroke that makes an amount, so totals follow |
| `change` | `number \| null` | when somebody is done with a new amount: they left, pressed Enter or took the rest. For what is saved at once: it never comes for what the field refuses (no amount, beyond a limit, empty but `required`). An `error` of the Field around it refuses nothing, it only says something: a limit belongs in `max` |

## Exposes

`focus()`.

## Keys

| Key | What |
|-----|------|
| Tab into it, or the first press | selects the amount, the next digit replaces it. A second press sets the cursor |
| Enter | takes the amount as it stands, then sends the form |

## Gotchas

- In a row of a table too: a `Field` with `hideLabel` around it. Without one a refused amount has a red
  line and the browser's own bubble.
- Cents, not euros: `Math.round(euros * 100)` belongs where the data comes in, once.
- On a phone the number pad has no minus and no plus. Where amounts below zero are normal, set `min` below 0,
  where people add up receipts, pass `inputmode="text"`: the whole keyboard comes.
- Taxes are worked out with whole cents too; `amount` does not round for you except to the last decimal.
