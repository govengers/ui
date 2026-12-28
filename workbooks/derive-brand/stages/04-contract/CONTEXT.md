# Stage 04: contract

## Input
`brands/<name>/DESIGN.md` as `derive.ts` wrote it; the human's picks.

## Process
1. Replace every `<placeholder>`: product, tone, three adjectives, what the user must never feel, the
   pages. Ask in one message for what no source answers. Tone comes from how the brand speaks
   (formal or not, du or Sie), said as how the product should feel, not copied from its slogans.
2. Decisions the human made against a note (white text on a faint colour is not possible; a red
   primary Button is, with `redPrimary`) go into the Decisions table with the reason.
3. Order the implementation plan for this product: strike what it does not need, name the first real
   list and record. Keep "stop after any step".
4. In the target project: copy `brands/<name>/` to `docs/brand/` (sheet, preset, no screenshots of
   other people's pages), then `start-project` with two names: the look the brand was blended from is what `copy start` gets,
   the brand is the preset its stage 03 installs with this `DESIGN.md`. A project that is set up already takes `copy look <look>`
   for the start and goes to that stage 03, too, which merges this `DESIGN.md` into its own; its pages are then looked at with `review-ui`. `design-direction` is not needed.
5. Deriving again later overwrites `DESIGN.md` next to the sheet, never the project's copy: carry the
   "Brand to interface" table over by hand.

## Output
```
DESIGN.md: <n> placeholders left (0 expected)
plan: <n> steps, first page: <name>
handed to start-project: look <preset>, brand <name>, blend <...>|not yet
```

## Completion
Proceed to `05-learn`.
