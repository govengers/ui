# Stage 01: resolve

## Input
Piece names, or a need in the human's words ("I need a file upload").

## Process
1. Source checkout as in `start-project` 01 (`$GOVENGERS_UI`, `~/github.com/govengers/ui`, or a
   shallow clone); record the commit.
2. A need instead of a name: read `<source>/INDEX.md` (one read, 16 KB), else grep the word in the
   cards' `intent`; "Not here, use this" at its end says what stands in for a piece that does not
   exist. Check the choice against the card's "Use something else when"; propose the piece, do not
   copy a second candidate "just in case".
3. `bun <source>/scripts/needs.ts <Name...>` prints the closure in the order to copy it, with every
   file, npm package, `ui.*` message and token; keep it for the next stages. Read the cards of the
   pieces you were asked for, not of all they use.
4. For each piece in the closure check the project (`src/ui/<Name>/`, `src/ui/blocks/<Name>/`,
   `src/pages/<Name>/`, `src/ui/<name>.ts`) and read its header line: same commit = skip; older =
   upgrade candidate (stage 02 step 4); absent = copy.

## Output
```
source: <path> @ <commit>
closure (in order): <Name (copy|skip @ commit|upgrade from commit)> ...
livewire needed: <yes|no>
```

## Completion
Proceed to `02-copy`.
