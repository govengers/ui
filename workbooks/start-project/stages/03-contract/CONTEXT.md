# Stage 03: contract

## Input
`DESIGN.md` as the command wrote it, with the look, the letters and the recipes that go with it filled in.

## Process
1. `derive-brand` left a `DESIGN.md` ("Brand to interface" stands in it): it replaces this one; its preset goes to
   `src/ui/presets/`, its fonts file to `src/ui/fonts/`, both into `src/main.ts` in place of the look's. Go on with step 3.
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
