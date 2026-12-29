---
name: NumberField
tier: primitive
group: Input
line: A quantity, hours or a percentage, typed or changed with minus and plus, safe from the wheel
intent: [quantity, number input, stepper, plus minus, counter, amount of pieces, hours, percentage, pack size, unit, spinbutton]
uses: [amount, Field, Icon]
livewire: false
status: ready
laws: [fittss-law, postels-law, jakobs-law]
---

# NumberField

A number somebody counts or measures. It is typed, or changed with minus and plus, which are 44 px on
touch screens and 64 px at `size="xl"`, for gloves. Held down they go on, faster and faster. The wheel
never changes it. It reads `1.234,5` and `1234.5` in every language and writes it as the page does.

## When to use it

- Pieces, boxes, hours, metres, a percentage, a limit.
- What comes in packs: `pack`.

## Use something else when

- An amount of money: [MoneyInput](../MoneyInput/MoneyInput.md).
- A number nobody counts with (a postal code, a customer number): [Input](../Input/Input.md) with
  `inputmode="numeric"`.
- One of a few sizes: [RadioGroup](../RadioGroup/RadioGroup.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `NumberField.vue` | to use it: skim; to change it: read | the behaviour |
| `steps.ts` | to change how it steps, rounds to packs or repeats | plain functions, tested |
| the cards of `amount`, `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `NumberField.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `number \| null` | `null` | `null` while nothing stands there, or nothing that is a number |
| `min`, `max` | `number` | none | minus and plus stop there; a typed number beyond stays and is refused with the limit |
| `step` | `number` | `1` | what minus, plus and the arrow keys add. With `pack` it is one pack |
| `pack` | `number` | none | it comes in packs of so many: steps go by packs, a typed number becomes whole packs, upwards, and the Field says so. The value is whole packs from the first digit on, so a total beside it never changes when somebody is done; the Field says it as soon as the typing pauses. The limits are whole packs, too: with `max` 90 and packs of 12, 90 is refused with "At most 84" |
| `digits` | `number` | those of `step` | decimals. Given, they always stand there: `2.50` in a column. Without it as many as the number needs: `2.5`. A finer number is rounded, and the Field says so; what is a thousand in another language, too: "Read as 1, not as 1,000." |
| `maxDigits` | `number` | none | decimals somebody may type where `step` has fewer: whole pieces with plus, `2.5` by hand |
| `unit` | `string` | none | `pcs`, `h`, `%`, behind the number |
| `buttons` | `boolean` | `true` | `false`: only the number, for a column of hours or a percentage |
| `align` | `start \| end` | `end` | where the number stands without buttons: at the end, so that figures stand under each other, or at the start among fields of words |
| `block` | `boolean` | `false` | as wide as its place; without it as wide as a quantity needs |
| `size` | `sm \| md \| lg \| xl` | `md` | the height of the Button of that size; `xl` is 64 px high with a large figure, for gloves |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `placeholder`, `disabled`, `readonly` | native | | passed through; read only has no buttons |

```vue
<Field label="Castors" hint="Sold in packs of 12."><NumberField v-model="castors" name="castors" :min="0" :max="90" :pack="12" unit="pcs" /></Field>
<Field label="Hours"><NumberField v-model="hours" name="hours" unit="h" :min="0" :max="24" :step="0.25" :buttons="false" /></Field>
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `number \| null` | with every step, and with every keystroke that makes a number |
| `change` | `number \| null` | when somebody is done with a new value: they let go, left the field or pressed Enter. For what is saved at once: it never comes for what the field refuses (no number, beyond a limit, empty but `required`). An `error` of the Field around it refuses nothing, it only says something: a limit belongs in `max` |

## Exposes

`focus()`.

## Keys

| Key | What |
|-----|------|
| Up, Down | one step |
| Page up, Page down, Shift with Up or Down | ten steps |
| Tab into it, or the first press | selects the number, the next digit replaces it. A second press sets the cursor |
| Enter, Ctrl or Cmd with Enter | takes the number as it stands, then sends the form; a text that is no number is empty by then, never the number from before |

## Agent

The `<input>` is a `spinbutton` with its value, unit and limits. A driver types into it like into any
text field; the buttons are named "Increase Castors" and "Decrease Castors".

## Gotchas

- `min` and `max` are the numbers themselves, not strings, and `modelValue` is a number: an empty field
  is `null`, never `0`.
- The buttons are not stops for the Tab key: the arrow keys do the same.
- In a row of a table too: a `Field` with `hideLabel` around it. Without one a refused number has a red
  line and the browser's own bubble.
- `3*12` is worked out, three boxes of twelve ([amount](../amount.md)). So `+` and `-` are typed, they are no steps.
- Its own unit may stand behind the number: `24 pcs`, `3%`. Another one is refused: 15 MIN are not 15 hours.
  So is `20-2%` in a field that counts percent: two percent of 20, or two percent less?
