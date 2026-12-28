# Stage 02: scripts

## Input
The views from `01-look`.

## Process
1. `bun run lint`: every finding is MAJOR at least, with its rule. `bun run check`: an error is MAJOR.
2. A token or the preset changed: every pair of colours is measured, `bun <checkout>/scripts/contrast.ts` run in a folder that holds
   `ui/tokens.css` and `ui/presets/<name>.css`. A failing pair is MAJOR, with its ratio.
3. A copied file whose first line has no `govengers/ui <Name> @ <commit>`: MINOR. New in `src/ui/` and not from the collection: does
   `copy list <word>` know a piece for it? Then MAJOR, with its name.

## Output
```
lint: <n: rules>   check: <clean|n>   colours: <n/n|unchanged>
```

## Completion
Proceed to `03-checklist`. Clean scripts prove little: they see no picture.
