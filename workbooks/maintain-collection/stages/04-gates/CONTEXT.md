# Stage 04: gates

## Input
Everything from stages 02 and 03.

## Process
A pattern, a note or a text has no picture and no controls: 1, 5 and 7. A token or a look: 1, 2, 3, 5 and 7.

1. `just index` writes `INDEX.md` and says what a card lacks. `bun run check`, `just lint`, `just test`: clean. `scripts/contract.test.ts` holds the card against the code.
2. `just contrast`: every look in both themes, the known pairs and each rule that sets a colour and its ground by tokens. A colour on the ground of something around it, a mix
   or an inline style it does not see: look there yourself. A new pair goes into `pairs` of `scripts/contrast-core.ts`, one
   that is no text or mark into `exemptPairs` of `scripts/contrast.ts` with the reason. `just look-distance` when a look changed its structure.
3. Pictures, by the folder of the piece (`ui/Button`, `ui/blocks/FileUpload`, `pages/ListPage`): `just look ui/<Name> --widths=1280,390,320 --themes=light,dark --looks=neutral,ledger,signal --full`, and once more for every overlay, without `--full`: `--press=<css>` for a menu or a dialog,
   `--hover=<css>` for what a pointer opens, a real Tab for what the focus shows. It has to stand in the picture. Without Chrome on this
   machine `eval "$(just browser)"` first. Open every picture and judge it by `workbooks/review-ui/checklist.md`; "nothing found" in a line of the script proves little.
   Fix and look again. A token change: the pieces that read it too.
4. Controls: `just touch-probe --only=<Name>`, every target 44 by 44 px on touch.
5. `bun run build` makes the site and checks every address, size and copy order in it. `just template-check` starts two projects with the copy command, copies all
   components and blocks into one with a list page and the examples that have a script (one over live data only where the records of a new project are enough; a usual call
   without its imports is for your eye), and type-checks, lints and builds them, that one also under stricter
   settings than ours. All pieces lie there together: `scripts/contract.test.ts` is what says that `uses` misses one. Another recipe: `just copy <Name> --to` a project
   and check it there.
6. `just screenshots --only=<Name>` for the pictures in the repository, `just screenshots-check` for one that is missing.
7. One commit for each piece, `<Name>: <what it does>`, naming the paths. No attribution of any kind.

## Output
```
check, lint, test, contrast, build, template-check: <clean|what failed>
seen: <looks, widths, themes, overlays>: <found and fixed>   commit: <sha>
```

## Completion
Proceed to `05-learn`.
