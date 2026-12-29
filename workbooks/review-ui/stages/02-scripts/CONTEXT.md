# Stage 02: scripts

## Input
The views from `01-look`.

## Process
1. `bun run lint`: every finding is MAJOR at least, with its rule. `bun run check`: an error is MAJOR.
2. A token or the preset changed: `bun run contrast` measures every pair of the look `src/main.ts` loads. A failing pair is MAJOR, with its ratio.
   No such script: say that the colours were not measured.
3. A copied file whose first line has no `govengers/ui <Name> @ <commit>`: MINOR. New in `src/ui/` and not from the collection: does
   `copy list <word>` know a piece for it? Then MAJOR, with its name.

## Output
```
lint: <n: rules>   check: <clean|n>   colours: <n/n|unchanged>
```

## Completion
Proceed to `03-checklist` and leave the findings until its step 5: clean scripts prove little, they see no picture, and a number read
first leads the eye.
