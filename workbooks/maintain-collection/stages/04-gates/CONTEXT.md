# Stage 04: gates

## Input
Everything from stages 02 and 03.

## Process
1. `bun run check` (0 errors), `bun scripts/ui-lint.ts ui pages` (clean), `bun test scripts ui
   pages demo/src` (green).
2. Tokens or presets touched: add any new text/surface pair to `scripts/contrast.ts`, then
   `just contrast` passes for every preset in both themes.
3. `just index` (INDEX.md regenerated; the card's front matter validated by `scripts/cards.ts`).
   `bun test scripts/contract.test.ts` holds the card against the code: props, events, slots, `uses`.
4. `just look ui/<Name> --widths=1280,390 --themes=light,dark --looks=neutral,ledger,signal`, once
   more with `--press=<css>` for every overlay; Read every picture and look at it, "nothing found"
   in its line proves little; fix and repeat. A look changed: `just look-distance`. The local
   Chrome hangs: `eval "$(just browser)"` first. Then `bun scripts/screenshots.ts --only=<Name>`.
   A token change: re-render the pieces that use it. A piece with controls: `just touch-probe
   --only=<Name>` (every target at least 44 by 44 px on touch, D87).
5. `README.md` tier table: add the name. A changed convention: a new numbered decision in
   `docs/design.md`, never an edit of an old one.
6. One commit per piece: `<Name>: <what it does in one line>`; no attribution footers.

## Output
```
check: 0   lint: clean   tests: <n>   contrast: <n/n|n/a>   index: current
pictures: <looks, widths, themes, overlays> looked at   screenshots: <Name>.light.png, <Name>.dark.png
commit: <sha>
```

## Completion
Proceed to `05-learn`.
