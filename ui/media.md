---
name: media
tier: primitive
group: Modules
line: Whether a media query matches, as a ref, for what CSS alone cannot decide
intent: [media query, breakpoint, is mobile, is phone, narrow screen, responsive script, matchMedia]
uses: []
livewire: false
status: ready
laws: []
---

# media

Whether the screen is a phone, wide enough for two panes, or operated by a finger, as a ref that follows
when the window changes. A single file, `ui/media.ts`.

## When to use it

- What is another element on a phone, not a narrower one: a `Sheet` instead of a `Popover`, a list instead of a table.

## Use something else when

- How many things of a row have room: [fit](fit.md).
- One pane or two: [Panes](Panes/Panes.md) decides for itself.
- Light or dark: [theme](theme.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `media.ts` | to change it | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `media.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `useMedia(query)` | a ref that says whether `query` matches, and follows; `false` where there is no screen to ask |
| `usePhone()` | the same for `(max-width: 48rem)`, the width at which `Dialog` and `Sheet` come from the bottom |

```ts
const phone = usePhone()
const wide = useMedia('(min-width: 60rem)')
```

## Gotchas

- What a stylesheet can say belongs there, in `@media` or, for the room of one element, `@container`: it is right from
  the first paint and costs no script. Reduced motion is in the tokens.
- Call it in `setup` or in an effect scope: it lets go of the query with it.
- What is open should not turn into something else under somebody's hands when a phone is turned: decide while it
  is closed, as `whileClosed` of [OptionList](OptionList/OptionList.md) does.
- A finger is `(pointer: coarse)`, not a narrow screen: a tablet is wide.
