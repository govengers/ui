# govengers/ui

A browsable, copy-paste collection of Vue 3 components, blocks and page recipes for business applications, with the site that shows
them, sample applications, and what an agent needs to build with them. Not a package: a project copies the pieces it needs. This file
routes a task to its workbook (`workbooks/README.md`); procedure lives there, facts in the cards.

## Where things are

| Path | What |
|------|------|
| `INDEX.md` | generated: every piece by group and by the words people say; read it before touching a piece |
| `ui/<Name>/`, `ui/blocks/<Name>/`, `pages/<Name>/` | primitives and layout; blocks, several pieces put together for one job, many of them over live data; page recipes. In each: `<Name>.md` (the card; its Load table names the files), `<Name>.vue` or several components, `<Name>.demo.vue`, tests |
| `ui/<name>.ts` with `ui/<name>.md` | modules: what several pieces share (place, modal, focus, drag, submit, format, now, ...) |
| `ui/tokens.css`, `ui/base.css`, `ui/motion.css`, `ui/fonts/`, `ui/presets/` | the only tokens, movements, letters and looks; `ui/tokens.md` says what each is for |
| `ui/messages.ts`, `ui/Icon/icons.ts` | the only `ui.*` texts and icon names |
| `patterns/`, `knowledge/laws-of-ux/` | a guide per task; the design knowledge |
| `workbooks/<task>/`, `skills/` | steps for a task; the thin entries that lead to them, and `govengers-ui`, the skill for a project without a checkout |
| `templates/` | what `scripts/copy.ts start` writes into a new project |
| `demo/src/site/`, `demo/src/samples/` | the site; the sample applications (`samples/README.md`) |
| `demo/src/fake/`, `demo/src/api/` | the server in the browser and livewire's client; a project without a server gets both as `src/mock/`, `src/api/`, one with a server has its generator write `src/api/` |
| `.feedback/` | what somebody spoke into the site (`Commentary`, `demo/src/commentary.ts`): never in git, never quoted in it; `bun run commentary` lists it |
| `scripts/copy.ts`, `scripts/copy/` | the copy command, here (`just copy`) and published as `copy.ts`, one file for Bun |
| `scripts/site.ts`, `scripts/site/` | the published files beside the site: HTML and Markdown for every page, `llms.txt`, `r/*.json`, the skill |
| `scripts/` | index, contracts of the cards, contrast, lint, pictures (`look.ts`), touch targets, the mounted-test harness |
| `docs/design.md` | every decision, numbered; a change is a new number |
| `journal/`, `TODO.md` | reports of runs and the monthly line; defects seen on the way |

## What to do

| Task | Workbook | Begin with |
|------|----------|------------|
| "set up the UI in project P", `ui-start` | `workbooks/start-project/` | `01-preflight` |
| "a direction, a look of its own for P" | `workbooks/design-direction/` | `01-brief` |
| "match our website, our brand guide", `ui-brand` | `workbooks/derive-brand/` | `01-sources` |
| "copy X into P", "I need a file upload in P", `ui-copy` | `workbooks/copy-piece/` | `01-resolve` |
| "build the customers list in P", "new page", `ui-page` | `workbooks/build-page/` | `01-shape` |
| "review the UI of P", "review this PR's pages", `ui-review` | `workbooks/review-ui/` | `01-look` |
| "work through my feedback", "take my commentary", "listen for my feedback", `ui-feedback` | `workbooks/work-through-feedback/` | `01-read` |
| "add or change a piece, token, look, text, icon, pattern or note here", `ui-maintain` | `workbooks/maintain-collection/` | `01-place` |
| "groom the workbooks, compile the run reports" | `workbooks/groom/` | `01-collect` |
| anything else | none: `INDEX.md`, the card, the code, the rules below | |

Load the workbook's `CONTEXT.md`, the current stage, and what that names. Do not browse other workbooks or pieces.

## Rules

1. **Copy, never import.** Nothing here becomes a package; a project's copy is its own, stamped with the commit it came from.
   Improvements come back here as a `maintain-collection` run.
2. **The card is the contract.** Props, slots, events, live data, what an agent finds and gotchas live in `<Name>.md`; the code must not know more than
   the card says. The site, `INDEX.md`, the published files and the copy command are made from it. `just index` and the tests hold names, `uses`, files and links
   against the code, for the component that is called like its card; its other components, types, defaults, payloads and what a sentence claims you compare
   yourself. Before you change a piece: its card, and `just needs <Name>` for the pieces a copy of it brings
   (`just copy <Name> --dry --to <project>` for all that a project would get).
3. **Tokens are the only knob.** Components read `var(--ui-*)`, looks override tokens, `just lint` finds hex, px, faces and movement that are none, not a
   colour by its name or a length in rem. A look no token
   expresses is a request for a token.
4. **Native first, accessibility not negotiable:** names, focus, 44 px on touch, measured contrast, reduced motion. No minimalism trims these.
5. **Agent experience over developer experience:** explicit imports, one way per job, one screen per file, variants as attributes, everything a script
   can check checked by one.
6. **The accessibility tree is the agent tree:** `data-page`, `data-action` = the name of the call, `name` on fields.
7. **What is published is built from here.** Never write into `demo/dist`; a wrong sentence on the site is a wrong sentence on a card. `bun run build` checks
   the addresses of the site, the links in the Markdown and the sizes; a heading after `#` and what leads elsewhere you open yourself.
8. **Gates before done:** `bun run check`, `just lint`, `just contrast`, `just index`, `just test`, `bun run build`; `just template-check` when a template, a module or
   the copy command changed; `just opens` after the build when the site's start or its bundling changed (D207); pictures of what changed, looked at (`just look`, judged by `workbooks/review-ui/checklist.md`); `just touch-probe --only=<Name>` for a
   piece with controls. Never claim a check you did not run.
9. **Learn loop.** A workbook run ends with `workbooks/_shared/learn/CONTEXT.md`: always one line in `journal/<yyyy-mm>.md`, and a report when something was
   wrong or missing. A wrong or missing sentence on a card is fixed in the run.
10. **Decisions are numbered, never edited.** A change of a convention is a new `Dnn` in `docs/design.md`.
11. **Commits:** one piece or one change per commit, `<Name>: <what>`; no attribution of any kind; never `git add -A` when scratch files may exist; push only when
    the human says so.
12. **Diction:** English, no em-dash, dates `dd.MM.yyyy`, concise. The repository is public: name no customer, employer or private project.
