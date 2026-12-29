# Stage 02: copy

## Input
The names from `01-resolve`.

## Process
1. `copy <Name...>`. It writes the files of the pieces and of all they need to `src/ui/` and `src/pages/` with their folders, each
   with the commit in its first line; adds the tokens to `src/ui/tokens.css` and the `ui.*` texts to `src/ui/messages.ts` that are
   missing there; keeps `src/ui/INDEX.md`. `--dry` shows it first. Keep the folders: the imports rely on them.
2. It names files it kept, because they are older or were changed here. Nothing broke by that. A newer piece needs the newer
   version of one it stands on, or the human wants it: `copy <Name...> --update` replaces every copy nobody has changed, without
   a name every copy in `src/ui/`. It speaks of copies from before `copied.json`: follow `patterns/updating-older-copies.md` of the checkout,
   or https://govengers.github.io/ui/patterns/updating-older-copies.md, with all of them at once.
3. Of a file that was changed here `--update` puts the new version beside it, as `<file>.new`. Bring the project's change into that text,
   let it take the file's place with its new first line, and delete the `.new`. Never overwrite somebody's change.
4. Never change a value in the project's `tokens.css` or a preset to make a piece fit.

## Output
```
copied: <Name...>   brought up to date: <Name...|none>   merged by hand: <file...|none>
tokens and texts added: <n>, <m>
```

## Completion
Proceed to `03-wire`.
