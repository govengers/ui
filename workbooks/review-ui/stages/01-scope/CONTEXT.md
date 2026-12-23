# Stage 01: scope

## Input
A PR number, a branch, or a ref (`git diff <ref>`).

## Process
1. List the changed files under `src/pages/`, `src/ui/`, `src/App.vue`, `src/main.ts` and any
   `messages.ts`, `actions.ts`, `*.list.ts`.
2. Map each to a page (`data-page` value) or a piece (`src/ui/<Name>/`); note pieces that are
   new in the project (not in `src/ui/INDEX.md`) and copies whose header commit changed.
3. Read `DESIGN.md`: preset, rules, recipes table, exceptions.
4. See it before reading rules or code: when the project runs, open each changed page at 1280 and
   390 px, light and dark, and write three lines per page before stage 02: what the eye meets
   first; what the page's one job seems to be; what looks wrong. The first impression comes once,
   and it is the user's. It does not run: say so with the reason; the verdict repeats it.

## Output
```
pages: <area.page (recipe|exception|none)> ...
pieces: <Name (copied @ commit | written here | changed)> ...
tokens or presets changed: <yes|no>
rendered: <pages x widths x themes | no (<reason>)>
first look: <page: eye | job | wrong> ...
```

## Completion
Proceed to `02-mechanical`.
