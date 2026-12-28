---
name: BrandPanel
tier: primitive
group: Surfaces
line: Ground in the brand's colours with a drawn pattern
intent: [hero panel, sign-in artwork, background pattern, brand panel, login side panel, pattern background, decoration]
uses: []
livewire: false
status: ready
laws: [aesthetic-usability-effect]
---

# BrandPanel

A ground in the chrome colours with a drawn pattern, for the free half of a sign-in screen or the
lead tile of a dashboard. The pattern comes from tokens: it follows preset and theme without an image.

## When to use it

- The free half of a sign-in screen, or the one leading tile of a dashboard.

## Use something else when

- Ordinary content: [Card](../Card/Card.md).
- Navigation in the brand's colours: [AppShell](../AppShell/AppShell.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `BrandPanel.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `BrandPanel.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `pattern` | `ruled \| stripes \| contours \| seeds \| none` | `none` | which one suits a preset: `patterns/choosing-a-look.md` |

## Slots

| Slot | Content |
|------|---------|
| default | a column from the top; `margin-top: auto` on a child sends it and what follows to the bottom |

## Agent

The pattern is hidden from assistive technology; the slot's content is read as usual.

## Gotchas

- Text on it is `--ui-on-chrome`. Pieces that paint `--ui-ink` or `--ui-muted` themselves do not belong on it; `TrendChart` has `tone="chrome"` for it.
- It fills its parent's height: give the parent one.
- `stripes` is a band of its own under the content, so the marking never runs behind text.
