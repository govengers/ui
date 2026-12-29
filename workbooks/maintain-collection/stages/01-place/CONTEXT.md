# Stage 01: place

## Input
The request: a new piece, a change to one, a token, a look, a text, an icon, a pattern, a note.

## Process
1. `INDEX.md`, then `bun scripts/copy.ts list <word>`. A piece that answers the need is extended, not doubled: one way for one job. A new piece takes
   its entry out of `scripts/not-here.ts`.
2. The place: primitive or layout piece `ui/<Name>/`, block `ui/blocks/<Name>/` (several pieces put together for one job, over live data or plain props), page recipe `pages/<Name>/`, module `ui/<name>.ts` beside `ui/<name>.md`
   (one with several files `ui/<name>/`), pattern `patterns/<slug>.md`, knowledge `knowledge/<area>/<slug>.md`. A new pattern, note or recipe folder is
   found by itself.
3. What projects have copied stays compatible. A token is renamed or removed only by a decision in `docs/design.md` that says what takes its place. A prop changes its
   meaning only with its name. Texts are added in `en` and `de`.
4. A new token needs two uses, or one use that every look answers differently. A new icon is pasted from Lucide into `ui/Icon/icons.ts`, in the
   alphabet, with its meaning in `names.ts` and its line under `## Names` in `Icon.md` (its test prints the list). A new npm package needs a decision with its reason.
5. A convention changes: a new numbered entry at the end of `docs/design.md`, never an edit of an old one. A piece that gets its third exception for one more view needs
   another rule instead: measure it in every view and look first (`ConnectionBanner`, D203).

## Output
```
kind: piece | recipe | module | token | look | text | icon | pattern | knowledge
target: <path>   extends: <Name|none>   decision: <new: why|none>
```

## Completion
Proceed to `02-build`.
