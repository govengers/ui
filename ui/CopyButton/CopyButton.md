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

Copies one value and says what became of it where the person is looking: the tick of every Button for two
seconds, or "Copy failed" until the next press, in words also where the button is an icon alone (D123). The
last value copied is the one in the clipboard, so a tick on another CopyButton goes when this one copied.
A screen reader hears "Copied" or "Copy failed", and no toast is needed.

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
| `value` | `string` | required | what is written to the clipboard, as the other side takes it: an IBAN without its spaces; a new value puts the button back to rest; an empty one disables it |
| `label` | `string` | `ui.copy` | the accessible name and the text at rest; name the thing ("Copy invoice number") wherever a page has more than one |
| `iconOnly` | `boolean` | `false` | the icon alone, with `label` as its tooltip |
| `size` | `sm \| md` | `sm` | Button's |
| `variant` | `ghost \| secondary \| primary` | `ghost` | Button's; `ghost` beside a value, `secondary` beside a field or among other Buttons, `primary` where copying is what the view is for: a secret shown once |
| `icon` | `copy \| link` | `copy` | `link` where the value is an address |
| `disabled` | `boolean` | `false` | as Button's, whose `reason` passes through: why there is nothing to copy |

`class` and `style` land on the root, every other attribute on the button.

## Events

| Event | Payload | When |
|-------|---------|------|
| `copied` | none | the browser took the value |
| `failed` | none | the browser refused, or has no clipboard (a page without HTTPS) |

## Exposes

| Name | What |
|------|------|
| `forget()` | back to rest: the value was copied in another way, by hand after a refusal |

## Motion

The tick of Button's `done`: it grows in over the content and gives way again, `--ui-duration-fast` each.

## Texts

`ui.copy`, `ui.copied`, `ui.copyFailedShort`.

## Agent

A copy changes no data, so the button carries no `data-action`; it is found by its name, the `label`,
which a refusal stands behind ("Copy IBAN: Copy failed"). The root says `data-state="idle | copied | failed"`. An agent
reads the value from the page, not from the clipboard.

## Gotchas

- After a refusal the person copies by hand. There is no fallback through `execCommand`. Show the value beside the button, and
  let `failed` put it into a read-only `Input` that has the focus, all of it selected: text on the page cannot be selected
  without a mouse. It holds `value` itself, where the page writes it in another way ("2.214,36 €" for `2214,36`). The demo does it.
- The width stays when it copied. A refusal may make the button wider, an icon alone by its words: keep the
  value beside it on one line where there is room.
- Where the value matters (a secret shown once), add a line of your own on `failed`, as ApiKeyManager does.
- A write that settles after a newer press, a new `value`, the unmount or what a later press on another
  CopyButton copied changes nothing and emits nothing. A secret is forgotten once the parent has emptied `value` or unmounted the button; what
  already reached the clipboard stays there.
- The status text stands beside the button, not in a toast, so it is also read inside a modal
  dialog, where the rest of the page is inert.
