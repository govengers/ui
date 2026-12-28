---
name: SplitButton
tier: primitive
group: Actions
line: Button for the usual way to do something, with the other ways to do it behind a chevron
intent: [split button, button with menu, button dropdown, action variants, dropdown button, more ways, post and print, send later]
uses: [Button, focus, Icon, Menu, shortcuts]
livewire: false
status: ready
laws: [hicks-law, law-of-proximity, pareto-principle]
---

# SplitButton

One action in its usual form, one press away, and its variants behind the chevron: "Issue and send", with "Issue
without sending" beside it. Two Buttons that look like one, a tab stop each.

## When to use it

- One way is right most of the time, and two to five others do the same thing with another ending.
- As the main action of a form, a dialog or a page header, once per view.

## Use something else when

- The actions differ from each other: [Button](../Button/Button.md) for the main one, [Menu](../Menu/Menu.md) for
  the rest.
- None is the usual one: [Menu](../Menu/Menu.md) with a trigger that says what is chosen there.
- The choice stays and is sent with the form: [RadioGroup](../RadioGroup/RadioGroup.md) or
  [Select](../Select/Select.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `SplitButton.vue` | to use it: skim; to change it: read | the shape of the two |
| the card of `Menu` | to write `items` | an entry and what it may have |
| the card of `Button` | when `loading`, `done` or `reason` show up here | what they do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `SplitButton.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `MenuEntry[]` | required | the other ways, as Menu takes them: `label`, `hint` (what is different), `action`, `run`. Without any it is a plain Button |
| `variant` | `primary \| secondary` | `primary` | |
| `size` | `sm \| md \| lg` | `md` | Button's |
| `type` | `button \| submit` | `button` | of the main one; a way in the menu calls its `run` |
| `loading` | `boolean` | `false` | it runs, whichever way was taken: the main one says so, the chevron waits |
| `done` | `boolean` | `false` | it went through: the tick, on the main one |
| `disabled` | `boolean` | `false` | both |
| `reason` | `string` | none | why, in a sentence, on both |
| `block` | `boolean` | `false` | full width |
| `keys` | `Keys` | none | the shortcut of the usual way, as at Button; a way in the menu has its own |
| `menuLabel` | `string` | `ui.otherWays` | the name of the chevron and its menu; name the act: "Other ways to issue" |

`class` and `style` land on the root, every other attribute and `@click` on the main Button.

```vue
<SplitButton :items="ways" menu-label="Other ways to issue" data-action="issueInvoice" :loading="busy" :done="done" @click="submit">Issue and send</SplitButton>
```

## Slots

| Slot | Content |
|------|---------|
| default | the usual way, as a verb and its object |
| `icon` | an `Icon` before it |

## Keys

| Keys | What |
|------|------|
| `Tab` | the main one, then the chevron |
| `Enter`, `Space` | press; on the chevron they open the menu, whose keys are Menu's |

## Motion

The chevron turns over while its menu is open. The rest is Button's and Menu's.

## Texts

`ui.otherWays`.

## Agent

The main Button carries `data-action`, each way its own `action`, often the same call with other arguments: their
names tell them apart. While it runs, the main one is `aria-busy` and `aria-disabled`, and the chevron is off: `disabled`, or
`aria-disabled` where it has the focus or a `reason`. Its menu opens by no way then, and one that is open closes.

## Gotchas

- A press on a way does it at once; it does not become the main one. What was used last would otherwise change
  what a practised hand does without looking.
- What destroys is not a way of saving. It stands apart as a `danger-quiet` Button.
- In a form, `type="submit"` sends it the usual way, also by Enter in a field. A `run` that sends as well sets
  what differs, calls `requestSubmit()` on the form, so that the same fields are checked (`submit()` of `useSubmit`
  checks none), and sets it back at once: after a refused text, Ctrl and Enter go the usual way again.
