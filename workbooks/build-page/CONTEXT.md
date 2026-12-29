# build-page (L1)

One new page, from a recipe or after a page of a sample application, against the project's `DESIGN.md`. The order is what keeps it
short: first the records, then the page, then its states, then looking at it. Every page of the product goes through this;
a page that looks unlike the one beside it is a defect.

**Where things stand.** With a checkout of govengers/ui (`$GOVENGERS_UI`, else `~/github.com/govengers/ui`) the paths below are its
paths. Without one, the same texts are published: `pages/<Recipe>.md`, `ui/<Name>.md`, `ui/blocks/<Name>.md`, `patterns/<name>.md`,
`apps/<name>.md`, all under https://govengers.github.io/ui/. `copy` is the command of `copy-piece`.

## Load

| Resource | When | Why |
|----------|------|-----|
| `stages/<current>/CONTEXT.md` | always | contract |
| the project's `DESIGN.md`, `src/ui/INDEX.md`, `src/router.ts` | stage 01 | the contract, what is there |
| the recipe's card, or the page of one sample application | stage 01 | shape and reasons |
| `patterns/working-without-a-backend.md` | stages 02 and 04, while the data lives in the browser | one kind of record from end to end; how to see every state |
| `src/api/api.ts` | stage 02, with a server | its reads and calls |
| the copied recipe, all its files | stage 03 | what is changed |
| the card of a piece you use yourself | stage 03 | props, slots, gotchas |
| `patterns/showing-live-data.md` | stage 04, when the page reads on its own beside the recipe's blocks | the four states |
| `docs/ui/knowledge/laws-of-ux/<law>.md` | stage 05, the laws the card names ("Review with" on a published page) | what to ask of the page |
| `workbooks/_shared/learn/CONTEXT.md` | last stage | what to write down |

## Do not load

| Resource | Why |
|----------|-----|
| a second recipe, a second application | one shape per page; two make a page that is neither |
| the source of the pieces, `src/mock/` but for `data.ts`, `src/api/runtime.ts` | their cards and the pattern say all a page needs |
| `scripts/ui-lint.ts` | it names rule, line and remedy when it runs |
| `ui/tokens.css`, presets | a page changes no token |

## Stages

1. `01-shape`: what the page is for, and the recipe or the page it follows
2. `02-data`: the records, their rows, their calls
3. `03-compose`: the recipe under the records' name, then the fields, the texts, the route
4. `04-states`: loading, empty, nothing found, error, too much; what an agent finds
5. `05-verify`: types, lint, four pictures, one walk through it
6. `06-learn`: what the next run should know
