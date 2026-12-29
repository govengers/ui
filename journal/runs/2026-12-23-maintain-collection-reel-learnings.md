---
date: 23.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: about 3 h, five parallel lanes, each with its own review
groomed: no
---

## Task
Read 29 public UI libraries, skills and effect kits and build what they showed to be missing here: D108 to D124.

## What went wrong on first try
- Browser scripts from about 16:20 -> every local Chromium hung on any page with text (macOS font service), reported only as `Timeout 30000ms exceeded` -> a Playwright 1.64.1 server in a Linux container and a `bun --preload` file that turns `chromium.launch` into `connect`
- Two lanes took the lint number UL-008 -> merge conflict -> the `:dir()` rule is UL-015
- Merged suite, `just test` only -> the Tooltip placement test failed because a Combobox test put a prototype method back on the wrong prototype -> it stubs and restores `Element.prototype` now
- `:dir(rtl)` worked on the dev server and not in the build, which rewrites it -> `[dir="rtl"]`, and a lint rule

## Instructions that were wrong or missing
- workbooks/copy-piece/stages/02-copy: a `//` header in a copied `.css` file drops the first rule after it / `.css` files get `/* */` (fixed now: yes)
- workbooks/copy-piece/stages/02-copy: said nothing about tokens a piece needs and the project lacks (fixed now: yes)
- workbooks/review-ui: could approve a page nobody had looked at (fixed now: yes)

## Questions I had to ask the human
- none; two are open: the Tooltip delay beside a warm neighbour, and whether server-side writes of an agent must wait for approval by default

## Pieces that did not fit
- none

## Gate friction
- touch-probe: measures a fixed list of selectors; `summary` and `role="option"` pass unseen
- contrast: does not see a mark painted over another element's ground; the pair is added by hand
- mounted tests see no RTL, overflow or tab stop of a scrolling box; the reviews found those with a browser

## Time sinks
- The hanging browser, and one shared `docs/design.md` and `INDEX.md` for five lanes

## Suggested improvements (for grooming)
- script: `launchBrowser` checks once that text renders and names the cause; an environment variable for a remote browser
- script: touch-probe measures `summary` and `role="option"`
- workbook maintain-collection stage 04: for a piece with a popup or a drawing, probe RTL, a long name and "Tab leaves in one step" in a real browser
- script/test/mount.ts: a shared click helper (Vue drops a click in the millisecond its listener was attached) and a stub helper that restores the original descriptor
