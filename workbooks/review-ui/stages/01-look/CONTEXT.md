# Stage 01: look

## Input
A PR, a branch, a ref (`git diff <ref>`), or the names of pages.

## Process
1. Which views does it touch, by the names of the changed files and the routes in `src/router.ts`: pages (`data-page`), pieces changed or new in `src/ui/`, overlays, states. A changed piece is looked at
   where it is used.
2. Run the project and take a picture of each view at 1280 and 390 px, light and dark, and one of its states loading, empty and failed
   (data in the browser: "Seeing every state" in `patterns/working-without-a-backend.md`). Open every picture. It does not run, or a view
   cannot be opened: say why, name what you will judge by the code alone, and give that view no level; the verdict repeats it.
3. Before reading any rule or code, three sentences for each view: what the eye meets first; "here a person is ___, and the next thing
   they do is ___"; what looks wrong. Write them down now, they cannot be had later.
4. Shrink the picture to a quarter. What leads now should be what the second sentence says.

## Output
```
views: <area.page>, <widths x themes> | not running: <reason>
<area.page>: <first> / <who, next> / <wrong>
```

## Completion
Proceed to `02-scripts`.
