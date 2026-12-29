# Stage 03: checklist

## Input
Pictures and sentences of `01-look`, findings of `02-scripts`, `checklist.md`.

## Process
1. `DESIGN.md` first: the page follows a recipe of its table, or stands under "Exceptions"; one that does neither is a BLOCKER (the sign-in follows `LoginPage`,
   also where the table does not say so). Beside its sibling page the
   title, the actions, the density and the words are the same; a difference no token explains is MAJOR.
2. A, from the picture alone. Then B, still with the picture. An item of A1 to A13 is MAJOR at least.
3. C with the running page: real Tab presses, one walk through the page's job, one error, one empty state, one long text, reload and Back. A picture shows no movement:
   watch what opens, comes and goes in its frames, or slowed down to a tenth in the browser's tools. Nothing lies over something else, nothing moves again after it came to rest,
   and a second press at once does not act on what came up under the pointer.
4. D by adding up: lines to totals, totals to the start page, states to dates.
5. E with the diff open and the findings of `02-scripts`. Where the page reads live data: loading is `!error && loading`; one failed read shows
   one notice with one Retry (an `EmptyState` with nothing there yet, else a `Banner`), but `forbidden` and `not_found` say so without one, for it would change nothing; own changes are not written into the list by hand; every submit runs once.
6. An agent's way in: `data-page` on the root, `data-action` equal to the call on what changes something, `name` on fields, every call of the page in its
   actions. MAJOR in a product with an agent, MINOR without.
7. At most eight findings for a view, one for each cause. For each: what the person experiences, the element by role and name, the item,
   the fix with a value.

## Output
```
| view | path:line | BLOCKER, MAJOR, MINOR | item | what happens to the person | fix |
```

## Completion
Proceed to `04-verdict`.
