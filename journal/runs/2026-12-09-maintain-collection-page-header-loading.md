---
date: 09.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: ~35 min
groomed: no
---

## Task
PageHeader `loading` (D107), brought back from a project copy where it was written first: a Skeleton bar holds the title's line and, unless known, the subtitle's; the header says `aria-busy`.

## What went wrong on first try
- `bun test ui/PageHeader` in a checkout last used before the jsdom harness -> `Cannot find package 'jsdom'` -> `bun install --frozen-lockfile` first.

## Instructions that were wrong or missing
- ui/Skeleton/Skeleton.md#Gotchas: said a Skeleton inside a heading is as tall as the heading's lines / one bar's box is 1.5em (padding plus the bar), taller than a heading's line box; lay it across a no-break space to hold one line (fixed now: yes).

## Questions I had to ask the human
- none. Added over the project copy: the heading reads `ui.loading` for assistive technology (the copy left an empty heading), and `withDefaults` with `loading: false` (D44).

## Pieces that did not fit
- PageHeader: a one-line bar cannot know a title that wraps on a phone; written as a gotcha.

## Gate friction
- none: check, lint, `just ci` (675 tests, 216/216 contrast pairs), index, screenshots, touch-probe all clean on first run.

## Time sinks
- none worth naming.

## Suggested improvements (for grooming)
- card Skeleton: a one-line variant that is exactly one line box of its parent, so pieces stop rebuilding the no-break-space trick.
- workbook review-ui: a layout-stability check with the socket held back and the browser's layout-shift entries per page, at 1440 and 390 px.
