# Stage 01: resolve

## Input
Names of pieces, or a need in the human's words ("I need a file upload").

## Process
1. A need instead of a name: `copy list <word>`. It knows the words people say, and what to take for a piece that does not exist.
   Nothing fits: read the finder once; never invent a piece.
2. Read the card. "Use something else when" decides between neighbours. Propose one piece, not a second one to be safe.
3. `src/ui/INDEX.md` says whether the project has it and from which commit. It is there: nothing to copy, but
   `copy <Name> --dry` prints what is left to do to use it; go to stage 03 with that. Only when the human asks for the newer version, or a newer piece needs it, is it brought up to date.
4. A whole new page is `build-page`, not this workbook.

## Output
```
pieces: <Name...>   there already: <Name @ commit...|none>
live data: <yes|no>
```

## Completion
Proceed to `02-copy`.
