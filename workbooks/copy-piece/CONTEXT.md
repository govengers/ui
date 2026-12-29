# copy-piece (L1)

Bring one or more pieces (component, block, page recipe, module) with all they need into a project, or bring its
copies up to date. A script does the copying; this workbook chooses, wires and checks. The copy is the project's own
afterwards.

**The command.** With a checkout of govengers/ui (`$GOVENGERS_UI`, else `~/github.com/govengers/ui`):
`bun <checkout>/scripts/copy.ts <args> --to <project>`. Without one: `bun copy.ts <args>` in the project, the file fetched
with `curl -fsSO https://govengers.github.io/ui/copy.ts`. Both do the same and say the same; below it is `copy`.

## Load

| Resource | When | Why |
|----------|------|-----|
| `stages/<current>/CONTEXT.md` | always | contract |
| the finder: `<checkout>/INDEX.md`, or https://govengers.github.io/ui/llms.txt | stage 01, when no name was given and `copy list <word>` finds none | every piece in one line, by group |
| the card of every piece asked for: the folder `INDEX.md` names (`ui/Button/Button.md`, `ui/blocks/FileUpload/FileUpload.md`, `pages/ListPage/ListPage.md`), or below https://govengers.github.io/ui/ `ui/Button.md`, `ui/blocks/FileUpload.md`, `pages/ListPage.md` | stage 01 | when to use it, an example, props, gotchas |
| the project's `DESIGN.md`, `src/ui/INDEX.md` | stage 01 | what is there, which look |
| the project's `src/api/api.ts` | stage 03, for a piece with live data | its descriptors |
| `workbooks/_shared/learn/CONTEXT.md` | last stage | what to write down |

## Do not load

| Resource | Why |
|----------|-----|
| the cards of what comes along | the script knows the order; read one when you call that piece yourself |
| `.demo.vue`, `*.test.ts` | not copied, not needed to copy |
| pieces outside the need | one copy per need; browsing invites pieces nobody asked for |

## Stages

1. `01-resolve`: from a need to names
2. `02-copy`: run it, settle what it kept
3. `03-wire`: packages, data, the first use
4. `04-verify`: types, lint, a look at it
5. `05-learn`: what the next run should know
