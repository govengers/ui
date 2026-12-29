# start-project (L1)

Set a project up so that every page after this one follows one contract: one look with its letters, the frame, the
texts, `DESIGN.md`, the mechanical rules, the workbooks and skills. One command writes all of it; this workbook chooses the
look, settles what the project had already, fills the contract and looks at the result.

**The command.** With a checkout of govengers/ui (`$GOVENGERS_UI`, else `~/github.com/govengers/ui`):
`bun <checkout>/scripts/copy.ts start <look> --to <project>`. Without one: `bun copy.ts start <look>` in the project's folder, the
file fetched with `curl -fsSO https://govengers.github.io/ui/copy.ts`. Below it is `copy`.

## Load

| Resource | When | Why |
|----------|------|-----|
| `stages/<current>/CONTEXT.md` | always | contract |
| `patterns/choosing-a-look.md`, or https://govengers.github.io/ui/looks.md | stage 01, when the human named no look | which look for whom |
| `templates/README.md`, or https://govengers.github.io/ui/agents.md | stage 02 | what the command writes, in both shapes |
| `workbooks/design-direction/` | after stage 02, only when a direction is wanted | from a brief to a look of its own |
| `patterns/adding-to-an-app-that-exists.md` | stage 02, in an app with its own frame | the three places to change |
| `workbooks/_shared/learn/CONTEXT.md` | last stage | what to write down |

## Do not load

| Resource | Why |
|----------|-----|
| cards, recipes | `copy-piece` and `build-page` load them when a page needs them |
| `demo/`, `ui/tokens.css`, the presets | the command copies them; nobody has to read them to start |

## Stages

1. `01-preflight`: the folder, the look, where the data comes from
2. `02-start`: the command, and what it found there already
3. `03-contract`: `DESIGN.md`, the areas, the product's name
4. `04-verify`: types, lint, the first page in both themes and widths
5. `05-learn`: what the next run should know
