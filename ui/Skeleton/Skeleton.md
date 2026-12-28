---
name: Skeleton
tier: primitive
group: Messages
line: Placeholder in the shape of content that is still loading
intent: [shimmer, loading state, loader, spinner, skeleton, loading placeholder, placeholder text, content loader]
uses: []
livewire: false
status: ready
laws: [doherty-threshold, law-of-pragnanz]
---

# Skeleton

A shimmering placeholder in the shape of the content that is still loading: text bars, a circle
for an avatar, a rectangle for an image or a chart. It shows after `--ui-loading-delay`, with its
space held from the start. Hidden from assistive technology.

## When to use it

- The first load of a part of a page, in the shape and height of what will stand there.

## Use something else when

- A Button that is working: the `loading` of [Button](../Button/Button.md).
- Rows of a table: the `loading` of [Table](../Table/Table.md).
- A task that reports its progress: [JobProgress](../blocks/JobProgress/JobProgress.md).
- Loaded, and nothing there: [EmptyState](../EmptyState/EmptyState.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Skeleton.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look or the delay | the tokens it reads, `--ui-loading-delay` among them |

Do not load:

| Skip | Why |
|------|-----|
| `Skeleton.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `shape` | `text \| circle \| rect` | `text` | |
| `lines` | `number` | `1` | `text` only: that many bars, the last of several 60% wide |
| `width` | `string` | none | a CSS length, applied as inline style; text and rect default to the full width, a circle to `--ui-control-h` |
| `height` | `string` | none | a CSS length, applied as inline style; rect defaults to `--ui-space-16`, a circle follows its width |

## Agent

Skeletons carry `aria-hidden="true"`; the agent and a screen reader see the loading state through
`aria-busy="true"` on the container that is loading, which the block or page sets.

## Gotchas

- Text bars are sized in `em`, so a Skeleton inside a heading scales with it; one bar's box is
  1.5em (padding plus the bar), taller than a heading's line box. To hold exactly one line, lay the
  bar absolutely across a no-break space (PageHeader `loading`, D107).
- `width` and `height` are the only inline styles in the collection; they take lengths, never
  colours.
- Shows after `--ui-loading-delay`; a faster answer shows no placeholder (NN/g, response time
  limits: under a second needs no indicator). Its box is held from the start, so nothing moves
  when it appears. A CSS animation delay, no JavaScript and no minimum display time.
- The delay runs again whenever the Skeleton's box is made anew: inserted again (moved to another
  parent), an ancestor back from `display: none` (a `v-show` panel, a closed `details`), a Table
  cell hidden on phones across the 48rem edge. That is about 400 ms of blank where a placeholder
  stood, never a placeholder that stays hidden.
- The content replaces the placeholder in one frame, on purpose: the box is held, so nothing moves,
  and a fade would only delay the text (`patterns/showing-a-change.md`).
- Show skeletons only for the first load (`!error && loading` without data). A refetch keeps the
  old data on screen instead of flashing placeholders.
- Reduced motion leaves a flat surface: `base.css` gives the shine the colour of the ground. The delay
  holds there too.
- Both colours are mixed from the ink with transparency, so the placeholder shows on every ground.
