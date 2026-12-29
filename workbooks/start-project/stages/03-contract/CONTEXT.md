# Stage 03: contract

## Input
`DESIGN.md` as the command wrote it, with the look, the letters and the recipes that go with it filled in.

## Process
1. `derive-brand` left a `DESIGN.md` ("Brand to interface" stands in it). In a new project it replaces this one. In a project with pages take over
   Direction, Preset and tokens with what stands under it, and the plan; keep its recipes, rules, exceptions and decisions, and add the change to
   the decisions with its date. Its `preset.css` goes to `src/ui/presets/<brand>.css` and into `src/main.ts` in place of the look's preset. The
   look's letters stay imported, `ui/fonts/<look>.css`, for the faces the brand leaves alone. For its own faces a fonts file comes after them once
   there is one, with its files and their licence; until then a system face shows. The layout of the frame, `AppShell layout` in `src/App.vue`, is
   that of the look. Go on with step 3.
2. Fill every line in angle brackets. The direction comes from what the human said; do not invent a product. What nobody
   said yet stays in brackets, and the report names it.
3. The recipes table: the pages the product needs, as far as they are known, each beside its recipe. The start page comes last:
   it leads to what the lists hold.
4. The areas in `nav` of `src/App.vue`: the most used first, five at most, one word each, named as the people call the things. An area
   without a page yet is left out, not shown empty.
5. Rule 6 starts with `none`: an agent in the application pauses before every submit.

## Output
```
DESIGN.md: filled, open: <lines|none>
areas: <names>
```

## Completion
Proceed to `04-verify`.
