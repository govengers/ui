# Stage 04: states

## Input
The page with its normal case.

## Process
1. The blocks of a recipe bring their states. For every other part of the page say what it shows:
   - loading: a `Skeleton` in the shape and size of what comes, never a spinner in an empty page;
   - nothing there yet: an `EmptyState` that says what will stand here and has the one action that starts it;
   - nothing found: says so and offers to clear the filter;
   - failed: with nothing there yet an `EmptyState` with `kind="failed"`, over rows that are there a `Banner` that `useFailure` keeps while it is tried again; both with what
     failed, what it means and Retry. A failed read never looks empty. `'code' in error ? error.code : undefined` tells what it is, for a
     lost connection has no code: `forbidden` and `not_found` say so without Retry, which would change nothing;
   - a count, a sum or a name beside a list whose own read failed: its place stays empty, never 0. The list says what failed;
   - old while reconnecting: the data stays. The frame of a project with a server says it (`ConnectionBanner`), and so does a `SearchTable`; a project whose data
     lives in the browser loses no connection.
   With the data in the browser each can be seen: "Seeing every state" in `patterns/working-without-a-backend.md`.
2. After an action the page shows its result by itself: the row changes where it stands, a new one is seen. What cannot be undone asks
   first; what can, happens and offers Undo for a few seconds.
3. What an agent finds, in the application or in a browser: `data-page` on `Page`, `data-action` with the name of the call on every button that
   changes something, a `name` on every field, every call of the page in `actions.ts`, bound with `useAgentAction`. A page that only reads exports an
   empty list there.
4. An action that may run without a person pressing it is written into rule 6 of `DESIGN.md`; without that, it pauses.

## Output
```
states: loading, empty, nothing found, failed: <part: what it shows>
actions: <names>
```

## Completion
Proceed to `05-verify`.
