---
name: CopyButton
tier: primitive
group: Actions
line: Button that copies one value and says whether it worked
intent: [clipboard, share link, copy button, copy to clipboard, copy link, copy id, copy value]
uses: [Button, Icon]
livewire: false
status: ready
laws: [doherty-threshold]
---

# CopyButton

Copies one value and says what became of it where the user is looking: a check and "Copied" for
two seconds, or an alert and "Copy failed" until the next press (D123). The width never changes,
a screen reader hears the same words, and no toast is needed.

## When to use it

- An id, a link or a key that people paste somewhere else.
- The value stands beside it as text, so that it can still be copied by hand after a refusal.

## Use something else when

- Any other action: [Button](../Button/Button.md).
- The outcome of an action somewhere else on the page: [Toast](../Toast/Toast.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `CopyButton.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Button`, `Icon` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `CopyButton.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `value` | `string` | required | what is written to the clipboard; a new value puts the button back to rest; an empty one makes a press do nothing, so the clipboard keeps what it holds |
| `label` | `string` | `ui.copy` | the accessible name in every state, and the text at rest; name the thing ("Copy invoice number") wherever a page has more than one |
| `iconOnly` | `boolean` | `false` | the icon alone, with `label` as its tooltip |
| `size` | `sm \| md` | `sm` | Button's |
| `variant` | `ghost \| secondary` | `ghost` | Button's; `ghost` beside a value, `secondary` beside a field or among other Buttons |

`class` and `style` land on the root, every other attribute on the button.

## Events

| Event | Payload | When |
|-------|---------|------|
| `copied` | none | the browser took the value |
| `failed` | none | the browser refused, or has no clipboard (a page without HTTPS) |

## Messages

`ui.copy`, `ui.copied`, `ui.copyFailedShort`.

## Agent

A copy changes no data, so the button carries no `data-action`; it is found by its name, which
stays the `label` in every state. The root says `data-state="idle | copied | failed"`. An agent
reads the value from the page, not from the clipboard.

## Gotchas

- Show the value beside the button as text that can be selected, or in a read-only field: after a
  refusal the user copies it by hand. There is no fallback through `execCommand`.
- The button is as wide as the widest of its three texts in the current language, so a short label
  has room to its left and right. Use `iconOnly` where that room is missing.
- With `iconOnly` a sighted user sees a refusal as the alert icon only; where the value matters
  (a secret shown once), show the text and add a line of your own on `failed`, as ApiKeyManager does.
- A write that settles after a newer press, a new `value` or the unmount changes nothing and emits
  nothing. A secret is forgotten once the parent has emptied `value` or unmounted the button; what
  already reached the clipboard stays there.
- The status text stands beside the button, not in a toast, so it is also read inside a modal
  dialog, where the rest of the page is inert.
