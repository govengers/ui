# Stage 03: wire

## Input
What the command printed under "Left to do".

## Process
1. Do its list in order: install the packages, import the piece, use it as "The usual call" and the example on its page do; the page on the site has an example
   that needs nothing the command did not bring, the demo in a checkout may use what only that site has. Props, slots and
   events are those of the card; Vue drops a prop or a slot that does not exist without a word, and the type check lets a slot pass.
2. A piece with live data takes descriptors as props: `live.x`, `calls.y`, `uploads.z` from `@/api/api`, never a fetch in the page.
   Missing ones: in `src/mock/data.ts` while the data lives in the browser (`patterns/working-without-a-backend.md`), else a task
   for the server; name it.
3. The project's generated client lies elsewhere than `src/api/`: rewrite the two import lines `@/api/runtime` and `@/api/vue` in
   the copy and say so.

## Output
```
packages: <names|none>   used in: <file>
descriptors: <names>   missing on the server: <names|none>
```

## Completion
Proceed to `04-verify`.
