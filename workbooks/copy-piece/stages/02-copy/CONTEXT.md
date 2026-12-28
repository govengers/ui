# Stage 02: copy

## Input
The closure from `01-resolve`.

## Process
1. For each `copy`: copy the directory to `src/ui/<Name>/` (block: `src/ui/blocks/<Name>/`,
   page: `src/pages/<Name>/`), leaving out `*.md`, `*.demo.vue`, `*.test.ts`. A card without a
   directory (`format`, `theme`, `agent`) names a single file or module directory under `ui/`:
   copy that file or directory.
2. Prepend the header line: `<!-- govengers/ui <Name> @ <commit> -->` as the first line of a
   `.vue` file, `// govengers/ui <Name> @ <commit>` in a `.ts` file,
   `/* govengers/ui <Name> @ <commit> */` in a `.css` file (CSS has no `//` comment: the browser
   drops the rule after it).
3. Keep the directory structure: relative imports between pieces depend on it (D39). Never
   flatten.
4. For each `upgrade`: `git -C <source> diff <old>..HEAD -- <dir>`; apply the hunks by hand onto
   the project's copy (it may carry local changes); update the header to the new commit. Never
   overwrite a copy blindly.
5. Tokens: list what the copied and upgraded files read (`grep -rhoE "var\(--ui-[a-z0-9-]+" <paths>
   | sort -u`). For each name missing from the project's `src/ui/tokens.css` that no copied file
   declares itself, bring over its declaration from `<source>/ui/tokens.css`, with the comment
   above it and its lines in the `data-density="compact"` and `(pointer: coarse)` blocks, and then
   the tokens that declaration reads. A name the source's `tokens.css` lacks too is set by a piece
   and read with a fallback: leave it. Never change a value the project has. CSS drops an unknown
   token without an error; the project's `ui-lint` reports it as UL-008 once its copy has the rule.
   A project set up before `ui/motion.css` existed gets that file too, imported after `base.css`, with
   the motion tokens and the reduced-motion rules of `<source>/ui/base.css`: the pieces rely on them.

## Output
```
copied: <Name...>   upgraded: <Name (old -> new, hunks applied)...>
tokens added: <names|none>
```

## Completion
Proceed to `03-wire`.
