---
date: 29.12.2026
workbook: maintain-collection
project: govengers/ui
outcome: done
duration: ~1 h
groomed: no
---

## Task
Every project works through its feedback in the application (D211): the recipe `Feedback`, both templates with it from the first start and one switch, the guide for the server.

## What went wrong on first try
- Panes under a PageHeader with tabs, neutral at 1280 px -> the panes pull themselves up by the page's margin and lay over the words of the tabs; a look with a narrow margin does not show it -> the header with tabs keeps no margin before `.ui-panes` (fixed now: yes, `ui/Panes/Panes.css`).
- FeedbackCapture sent into a generated client -> `about: string | undefined` does not fit `about?: string` under `exactOptionalPropertyTypes`, and only `just template-check` compiles the two together -> the key is left out when there is no subject (fixed now: yes, `feedback.ts`).
- "Show more" of a cursor list did nothing -> the table of the fake server did not say `cursor: true`, so no `next` came and nothing complained -> as `patterns/showing-live-data.md` says.
- `just look pages/Feedback --press='[data-status="done"]'` -> just hands the line to a shell once more, and the quotes are gone -> `bun scripts/look.ts` with the same flags.

## Pieces that did not fit
- Panes in a demo with several instances: on a phone the open pane covers the screen and all instances share one address, so the last one lay over all. A frame with `transform: translateZ(0)` holds each in its place.
- FeedbackCapture: one line of a report was drawn inside its details; now `FeedbackLine.vue`, which the log uses too.
- session: nothing asked for a role, each project wrote it itself; now `hasRole`.

## Time sinks
- Pictures of a page in Panes on a phone: `just look` has one press, and the report is a press behind the list. `--do` with a script reaches it.

## Suggested improvements (for grooming)
- script look: `--press` several times, one after the other.
- card Panes: a picture under a PageHeader with tabs in a look with a wide margin belongs to its checks.
- script fake server: a cursor read of a table without `cursor: true` could throw while developing; the real server's answer is as quiet.
