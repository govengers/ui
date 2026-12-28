# Stage 01: resolve

## Input
Names of pieces, or a need in the human's words ("I need a file upload").

## Process
1. A need instead of a name: `copy list <word>`, else the finder. Its last list, "Not here, use this", says what stands in for a
   piece that does not exist; never invent one.
2. Read the card. "Use something else when" decides between neighbours. Propose one piece, not a second one to be safe.
3. `src/ui/INDEX.md` says whether the project has it and from which commit. It is there and works: nothing to copy, go to
   stage 03. Only when the human asks for the newer version, or a newer piece needs it, is it brought up to date.
4. A whole new page is `build-page`, not this workbook.

## Output
```
pieces: <Name...>   there already: <Name @ commit...|none>
live data: <yes|no>
```

## Completion
Proceed to `02-copy`.
