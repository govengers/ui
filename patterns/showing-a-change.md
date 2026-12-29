---
name: Showing a change
tier: pattern
line: What moves when something changes, for how long, and what never moves
intent: [animation, motion, transition, reduced motion, enter and leave, moving rows, animated list, sliding tabs, hover effect]
uses: [Table, Tabs, Switch, Checkbox, Menu, Dialog, Sheet, Toast, Stepper, Button, Skeleton, Spotlight]
livewire: false
status: ready
---

# Showing a change

Motion answers one question: where did this come from, or where did it go. If a change needs neither
answer, it happens in one frame. The pieces below already move; a page rarely adds motion of its own.

## Which change moves

| Change | Motion | Time | Who does it |
|--------|--------|------|-------------|
| a control under the pointer | colour | `--ui-duration-fast` | the piece |
| a checkbox | its ground changes the colour, its mark is drawn; with reduced motion the mark fades | drawn in `--ui-duration-move`, faded and coloured in `--ui-duration-fast` | `Checkbox` |
| a switch | its thumb goes over and lands, its colour changes | `--ui-duration-spring`, the colour `--ui-duration-fast` | `Switch` |
| a press | none, the colour is there in the first frame | 0 | `Button` (D104) |
| a panel, a dialog or a toast comes | fade and a short travel | `--ui-duration` | `Menu`, `Dialog`, `Toast` |
| the same one leaves | the way back or a fade, faster: the user is done with it | `--ui-duration-fast` | the same (D93, D120) |
| a sheet, and a dialog on a phone | it slides in from its edge and back out | in `--ui-duration-slow`, out `--ui-duration`: it crosses the screen | `Sheet`, `Dialog` |
| another tab, chosen with the pointer | its mark slides to it: the line under it, or the ground of the tab, as the look has it. With the arrow keys it is there at once | `--ui-duration-move` | `Tabs` (D119) |
| a row comes, goes or changes places | the rows slide, a new one fades in, a removed one goes at once | `--ui-duration` | `Table` (D118) |
| data arrives where a placeholder was seen | the result fades in over it; after a quick answer it is simply there | `--ui-duration-fast` | `Skeleton` with `loading` |
| a value somebody just changed | tinted for a moment, then plain again: nothing travels | twice `--ui-duration-slow`, the first part of it still | `.ui-changed` |
| another step | its content comes from the side it lies on | `--ui-duration` | `Stepper` (D121) |

`--ui-duration-move` is `--ui-duration`, and as good as nothing (0.01 ms) under reduced motion: for a change of place that has no fade. Times, curves, distances and scales come only from the motion tokens (`ui/tokens.md`); the shared rules are
the classes of `ui/motion.css`: `.ui-panel`, `.ui-modal`, `.ui-sheet`, `ui-list` for `<TransitionGroup>`,
`.ui-swap`, `.ui-turn`, `.ui-arrive`, `.ui-changed`. Take one of them before you write a transition.

`Table` decides by itself: rows move when at least half of the longer list is in both, before and after,
and there are at most 50, so also after a filter that takes out a few. They do not on a first load, on
another page, when other columns stand there, and never for a change that starts above the screen, where the browser holds the row being read. A list you build yourself follows
the same rule.

## What never moves

- Focus rings and the highlight that follows the arrow keys: the eye has to find them at once.
- The first paint of a page, and a result nobody saw a placeholder for: it would arrive later.
- Validation while the user types, a value that ticks, a change of theme.
- The box that takes the pointer: a hovered card that lifts can slip from under the pointer at its
  edge. Move something inside it, or change a colour or a shadow.

## How to build one

- Move `translate` and `opacity`; a changed `height`, `width` or `top` lays the page out again in
  every frame. The exceptions here are the tab line and the fill of a progress bar, whose width nothing
  else depends on. `<TransitionGroup>` writes `transform`, so its move class transitions `transform`;
  with an explicit `@leave`, turn `:css` off for a change that swaps at once.
- Something with two states (open and closed) uses a transition, not keyframes: a second press half
  way turns it round where it is. Keyframes are for what only arrives.
- `translate` has no logical axis: mirror it under `[dir="rtl"]`. Not `:dir(rtl)`: Vite's build turns it
  into a list of languages (`ui-lint` UL-015).
- What travels in from the side must not widen the page: clip the box around it (`.ui-turns` for
  `.ui-turn`, which leaves room beside it, so that nothing comes in with a cut end; else `overflow-x: clip`) while it runs. Inside `overflow-x: auto` a slide down needs `overflow-y: hidden`, or a scrollbar
  flashes.
- Never wait for motion: the state, the focus and the call come first, the picture follows.
- Reduced motion is one number: `base.css` sets `--ui-motion` to 0, every distance and scale that is a
  multiple of it stands still, and what faded still fades. So a start or an end off the resting place reads
  `--ui-travel*` or `--ui-scale-in`, and a pure change of place takes `--ui-duration-move` (`ui-lint` UL-016).
  A loop runs once: show a still icon and a text. Script asks the same number, not the system:
  `getComputedStyle(document.documentElement).getPropertyValue('--ui-motion').trim() !== '0'`; the person may
  have said something else in the application (`<html data-motion="reduced|full">`). For a time it reads `--ui-duration`, `-fast` or `-slow`:
  `--ui-duration-move` and `--ui-stagger` are calculations, a script gets their text and no number, and what it moves takes 0 ms.
- A press changes the colour in the first frame; the label may move 1px, the box never does (UL-017).
- No animation library: CSS and `<TransitionGroup>` cover all of the above.

## Before it ships

1. What does the user learn from it? No answer: take it out.
2. Does the page widen or show a scrollbar while it runs, on a phone and right to left?
