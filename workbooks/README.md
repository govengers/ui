# Workbooks

What to do, step by step, for the tasks that come back: in this collection and in the projects made from it. Each is a folder of short texts for an
agent, after the Interpretable Context Methodology (ICM, arxiv 2603.16021): it says what to read, what not to read, and
what each stage hands to the next.

```
workbooks/<task>/
  CONTEXT.md              goal, what to load (Resource | When | Why), what not to load, the stages
  stages/NN-<name>/
    CONTEXT.md            Input, Process, Output, Completion; under 80 lines
```

`CLAUDE.md` at the root says which task is which workbook. Then only the workbook's `CONTEXT.md`, the current stage, and what that stage names are read. Nothing else.

| Workbook | Runs in | Task |
|----------|---------|------|
| `start-project` | a project | set it up in one look: frame, letters, contract, rules |
| `design-direction` | a project | from a brief to a direction and a look of its own |
| `derive-brand` | this repository, for a project | from a website or a brand guide to a look |
| `copy-piece` | a project | bring a piece with all it needs, or bring copies up to date |
| `build-page` | a project | one new page, from a recipe or after a sample application |
| `review-ui` | a project | judge pages: picture, scripts, `checklist.md`, verdict |
| `work-through-feedback` | both | what somebody spoke or wrote about the application becomes quick fixes, done at once, and larger tasks |
| `maintain-collection` | this repository | add or change a piece, token, look, text, pattern |
| `groom` | both | turn the reports of past runs into better workbooks, cards and scripts |

- Stages run in order and hand over a few lines of facts. A person may stop after any of them.
- The last stage of all but `groom` is `_shared/learn`: always one line in the journal, and a report when something was wrong or missing.
- What changes something outside the repository (a push, a pull request, a deploy) waits for a yes.
- `copy.ts start` puts `copy-piece`, `build-page`, `review-ui`, `work-through-feedback`, `design-direction`, `groom` and `knowledge/` into a project's `docs/ui/`. There the paths of the
  collection (`ui/<Name>/<Name>.md`, `patterns/<name>.md`) are found in a checkout, or published under https://govengers.github.io/ui/.
- The skills in `skills/` lead here: each names a workbook and where to begin. `skills/govengers-ui` is the one for a project without any of this.
