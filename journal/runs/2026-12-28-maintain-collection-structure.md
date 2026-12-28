---
date: 28.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: not measured
groomed: no
---

## Task
Looks that differ in structure (D128), after a design review: AppShell `layout`, `--ui-table-*`, `--ui-header-*`, `--ui-info*`, one whole demo application per look, live thumbnails on the Looks page. Also from the review: country Selects (a country typed as a word stopped the list), Tabs that never shrink under their label, BarList values in line on touch.

## What went wrong on first try
- A header band as a shadow on the header itself clipped focus rings -> a pseudo-element of its own.
- Tabs under a ruled header drew two lines -> the header drops its rule when it has tabs.

## Instructions that were wrong or missing
- none.

## Questions I had to ask the human
- none.

## Pieces that did not fit
- none.

## Gate friction
- none.

## Time sinks
- none worth naming.

## Suggested improvements (for grooming)
- workbook review-ui: compare one page in two looks side by side; "same page in another colour" shows at once.
