---
date: 28.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: not measured
groomed: no
---

## Task
Make new projects look different from each other without giving up one look per project: five presets (soft, ledger, signal, harbour, orchard), the tokens they need (D125), the pieces BrandPanel, TrendChart, BarList, ProgressRing, the recipes FigureDashboard, MosaicDashboard, Directory, LoginPage's `aside` slot, the pattern `choosing-a-look` and the demo's Looks page (D126).

## What went wrong on first try
- MosaicDashboard's bars showed the oldest months too low: a page of 100 orders covers them only in part -> `monthly(..., truncated)` leaves them out.
- BrandPanel's stripes ran behind the text -> a band of its own under the content.
- Tabs: a tab named "All" is 41 px wide on touch -> `min-width` on coarse pointers (fixed now: yes).

## Instructions that were wrong or missing
- workbooks/design-direction/stages/03-preset: listed three presets only (fixed now: yes).
- ui/Button/Button.md: named `--ui-accent-active` for the pressed primary (fixed now: yes).

## Questions I had to ask the human
- none.

## Pieces that did not fit
- none.

## Gate friction
- contrast.test.ts pins the primary Button's pressed token by name; changed with it.

## Time sinks
- none worth naming.

## Suggested improvements (for grooming)
- ui-lint UL-003 rejects `font-family: var(--ui-font-display)` too; `.ui-display` in base.css works around it (TODO of 16.11.2026).
