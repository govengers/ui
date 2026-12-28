# Stage 02: copy

## Input
The closure from `01-resolve`.

## Process
1. For each `copy`: copy the files `needs` lists for it, `ui/...` to `src/ui/...` and `pages/...` to
   `src/pages/...`. The list has no card, demo or test, and nothing a card's "Do not load" says to
   skip. Add the npm packages it names that the project lacks (`bun add`).
2. Prepend the header line: `<!-- govengers/ui <Name> @ <commit> -->` as the first line of a
   `.vue` file, `// govengers/ui <Name> @ <commit>` in a `.ts` file,
   `/* govengers/ui <Name> @ <commit> */` in a `.css` file (CSS has no `//` comment: the browser
   drops the rule after it).
3. Keep the directory structure: relative imports between pieces depend on it (D39). Never
   flatten.
4. For each `upgrade`: `git -C <source> diff <old>..HEAD -- <dir>`; apply the hunks by hand onto
   the project's copy (it may carry local changes); update the header to the new commit. Never
   overwrite a copy blindly.
5. Tokens: `needs` lists what the files read. For each name missing from the project's
   `src/ui/tokens.css`, bring over its declaration from `<source>/ui/tokens.css`, with the comment
   above it and its lines in the `data-density="compact"` and `(pointer: coarse)` blocks, and then
   the tokens that declaration reads. Never change a value the project has. CSS drops an unknown
   token without an error; the project's `ui-lint` reports it as UL-008 once its copy has the rule.
   A project set up before `ui/motion.css` existed gets that file too, imported after `base.css`, with
   the motion tokens and the reduced-motion rules of `<source>/ui/base.css`: the pieces rely on them.
   What a token is for stands in `<source>/ui/tokens.md`. A copied preset brings `ui/fonts/<look>.css` and
   the directories it names (woff2 and `OFL.txt`), imported before the preset.

## Output
```
copied: <Name...>   upgraded: <Name (old -> new, hunks applied)...>
tokens added: <names|none>
```

## Completion
Proceed to `03-wire`.
