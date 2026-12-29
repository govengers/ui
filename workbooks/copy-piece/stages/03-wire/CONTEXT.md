# Stage 03: wire

## Input
What the command printed under "Left to do"; `--dry` prints it again.

## Process
1. Where does it belong, and to what? Which page has it, and for uploads, comments, a history: to one record or to all of them. Not said and not to be seen from the page:
   ask. What belongs to a record is stored, read and sent with its id.
2. Do its list in order: install the packages, import the piece, use it as "The usual call" and the example on its page do. An example may show it among other
   pieces: the page then has the command that copies them, too, above it. Its records and calls are examples, yours take their place. The demo in a checkout may
   use what only the site has. Props, slots and
   events are those of the card; Vue drops a prop or a slot that does not exist without a word, and the type check lets a slot pass.
3. A piece with live data gets them as "With livewire" on its card says, mostly as props: `live.x`, `calls.y`, `uploads.z` from `@/api/api`, never a fetch in the page.
   Some read the connection by themselves and take nothing (`ConnectionBanner`).
   Missing ones: in `src/mock/data.ts` while the data lives in the browser (`patterns/working-without-a-backend.md`), else a task
   for the server; name it. A project with `src/session.ts` and no `src/api/api.ts` waits for its generated client: say so and stop, `mock-server` cannot
   answer its sign-in.
4. The project's generated client lies elsewhere than `src/api/`: rewrite the two import lines `@/api/runtime` and `@/api/vue` in
   the copy and say so.

## Output
```
packages: <names|none>   used in: <file>
descriptors: <names>   missing on the server: <names|none>
```

## Completion
Proceed to `04-verify`.
