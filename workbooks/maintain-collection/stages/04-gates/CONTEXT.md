# Stage 04: gates

## Input
Everything from stages 02 and 03.

## Process
1. `just index` writes `INDEX.md` and says what a card lacks. `bun run check`, `just lint`, `just test`: clean. `scripts/contract.test.ts` holds the card against the code.
2. Tokens or a look: `just contrast` for every look in both themes, a new pair of colours is added there first; `just look-distance` when a look changed its structure.
3. Pictures: `just look ui/<Name> --widths=1280,390 --themes=light,dark --looks=neutral,ledger,signal`, and with `--press=<css>` for every overlay. Without Chrome on this
   machine `eval "$(just browser)"` first. Open every picture and judge it by `workbooks/review-ui/checklist.md`; "nothing found" in a line of the script proves little.
   Fix and look again. A token change: the pieces that read it too.
4. Controls: `just touch-probe --only=<Name>`, every target 44 by 44 px on touch.
5. `bun run build` makes the site and checks every address, size and copy order in it. `just template-check` starts two projects with the copy command, copies every
   piece into one, and type-checks, lints and builds them under stricter settings than ours: it finds an import no copy brings.
6. `just screenshots --only=<Name>` for the pictures in the repository.
7. One commit for each piece, `<Name>: <what it does>`, naming the paths. No attribution of any kind.

## Output
```
check, lint, test, contrast, build, template-check: <clean|what failed>
seen: <looks, widths, themes, overlays>: <found and fixed>   commit: <sha>
```

## Completion
Proceed to `05-learn`.
