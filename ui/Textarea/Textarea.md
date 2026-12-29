---
name: Textarea
tier: primitive
group: Input
line: Multi-line text field that grows with its content
intent: [comment box, notes, textarea, multi-line text, description input, autosize textarea, character limit]
uses: [Field]
livewire: false
status: ready
laws: []
---

# Textarea

Multi-line text that grows with its content through CSS `field-sizing: content`, from `rows`
lines up to `maxRows`, then scrolls; whoever wants to see more pulls the corner. No JavaScript sizing.
Put it inside a `Field` for label, hint, error and count; it looks like `Input`.

## When to use it

- A note, a reason or a description as plain text.

## Use something else when

- One line: [Input](../Input/Input.md).
- Formatting, images or mentions: [Markdown](../blocks/Markdown/Markdown.md).
- A message with files, mentions and a Send button in the box: [Composer](../blocks/Composer/Composer.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Textarea.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Field` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Textarea.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| null` | `''` | |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `rows` | `number` | `3` | the height it starts with, in lines. With 1 it is as high as the Button beside it and has no corner to pull |
| `maxRows` | `number` | `12` | the lines it grows to on its own. A longer text shows half a line more, cut through, and a shade at the foot until its end is reached |
| `size` | `sm \| md \| lg` | `md` | the text size of the Input of the same size |
| `limit` | `number` | none | most characters. The Field counts, nothing is cut off, and a longer text is refused with how much is too much |
| `placeholder`, `disabled`, `readonly` | native | | passed through, like every attribute |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string` | on every input |

## Exposes

`focus()`, `select()`.

## Keys

| Key | What |
|-----|------|
| Enter | a new line |
| Ctrl or Cmd with Enter | presses the first submit button of the form around it. While that is disabled or busy nothing happens. A form without one is sent, as by Enter in an Input. Say the key on the button: `<Button type="submit" keys="mod+enter">`. A page that uses the key for something else prevents the event |

## Motion

None: the box grows in the frame in which the line is typed.

## Agent

The root is the native `<textarea>`, so `name`, `aria-label` and `data-action` land on the
control itself. The driver fills it like any text field.

## Gotchas

- `field-sizing: content` is in Chrome since 123, Safari since 26.2 and Firefox since 152. Older ones
  show a fixed `rows` height and the corner to pull. Do not add a JavaScript autosizer to close the gap.
- `limit` is not `maxlength`: that one throws away what was pasted without a word.
- The count needs a Field. Without one the limit still refuses the form.
- On touch screens the text is at least 16 px (`--ui-field-text-min`, D84), whatever the
  density: phone browsers zoom the page when a focused field's text is smaller.
