# review-ui (L1)

Judge changed or whole pages of a project: seen as a person sees them first, then by script, then against
`checklist.md` and the project's `DESIGN.md`. It ends with a level, findings somebody can act on, and what was not looked at. On its own
or as the interface part of a larger review.

## Load

| Resource | When | Why |
|----------|------|-----|
| `stages/<current>/CONTEXT.md` | always | contract |
| the running project, each page at two widths in both themes | stage 01, before any code | the first impression comes once |
| `checklist.md` (12 KB) | after the first look | what is judged, and how a verdict is written |
| the project's `DESIGN.md`, `src/ui/INDEX.md` | stage 03 | the contract, which wins over the checklist |
| the diff of `src/pages/`, `src/ui/`, `src/App.vue`, `src/main.ts`, `src/router.ts`, `src/LoginRoute.vue`, `src/mock/data.ts` | stage 03 | the code behind what was seen |
| the page of the recipe a view follows, its "Gotchas" and the laws it names | stage 03 | what the shape promises |
| `docs/ui/knowledge/laws-of-ux/<law>.md` | stage 03, when a law it names is in doubt | the questions to ask |
| `patterns/showing-figures.md` | stage 03, a page with a chart or a sum | its review questions |
| `workbooks/_shared/learn/CONTEXT.md` | last stage | what to write down |

## Do not load

| Resource | Why |
|----------|-----|
| the source of the pieces | they are judged in their own repository; a copy that was changed here is part of the diff |
| server code | a missing read is a finding, not a repair |
| pages the change does not touch | one sibling page is enough to compare with |

## Stages

1. `01-look`: every page before its code, three sentences each
2. `02-scripts`: types, lint, colours
3. `03-checklist`: picture, craft, interaction, content, code
4. `04-verdict`: levels, findings, what nobody looked at
5. `05-learn`: what the next run should know
