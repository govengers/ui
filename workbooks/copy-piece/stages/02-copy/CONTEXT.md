# Stage 02: copy

## Input
The names from `01-resolve`.

## Process
1. `copy <Name...>`. It writes the files of the pieces and of all they need to `src/ui/` and `src/pages/` with their folders, each
   with the commit in its first line; adds the tokens to `src/ui/tokens.css` and the `ui.*` texts to `src/ui/messages.ts` that are
   missing there; keeps `src/ui/INDEX.md`. `--dry` shows it first. Keep the folders: the imports rely on them.
2. It names files it kept, because they are older or were changed here. Nothing broke by that. A newer piece needs the newer
   version of one it stands on, or the human wants it: `copy <Name...> --update` replaces every copy nobody has changed.
3. A kept file that was changed here is merged by hand. With a checkout: `git -C <checkout> diff <its commit>..HEAD -- <folder>`,
   and apply the hunks. Without: the new text is `files[].content` in `r/<Name>.json`. Then put the new commit into its
   first line. Never overwrite somebody's change.
4. Never change a value in the project's `tokens.css` or a preset to make a piece fit.

## Output
```
copied: <Name...>   brought up to date: <Name...|none>   merged by hand: <file...|none>
tokens and texts added: <n>, <m>
```

## Completion
Proceed to `03-wire`.
