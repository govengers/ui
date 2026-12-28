# Stage: learn (shared, last stage of every workbook)

What cost time in this run is written down once, so that `groom` can turn it into a better workbook, card or script and
nobody makes the same guess again. A run in which nothing was wrong leaves one line, no report.

## Input
What happened: a wrong or missing instruction, a card that did not say what the code does, a gate that failed for an
unclear reason, a question you had to ask, a detour, and what worked in the end.

## Process
1. Fix what is safe to fix now: a wrong sentence on a card, a missing gotcha, a missing `ui.*` text. Do not restructure workbooks or
   skills in a run; that is grooming.
2. Something of the Input happened: write `journal/runs/<yyyy-mm-dd>-<workbook>-<slug>.md` from the template in
   `journal/runs/README.md` (in a project `docs/ui/journal/runs/`), only the sections that have something. Name the file and
   section that was wrong, the exact command that failed and the one that worked, and what you fixed (`fixed now: ...`).
3. Always one line in `journal/<yyyy-mm>.md` (in a project `docs/ui/journal/<yyyy-mm>.md`):
   `dd.MM.yyyy <workbook> <slug>: <outcome>`, with the report's name when there is one.
4. Defects of something else, seen on the way: one line each in `TODO.md`.
5. Commit, naming the paths, never `git add -A`. In a project the commit follows its own rules. Never push without a yes.

## Output
The line, and a report when there was something to say.

## Completion
Name the report in the final answer, or say that there was nothing. The human ends the run early: write what there is, with
`outcome: aborted`.
