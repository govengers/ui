# Stage 05: verify

## Input
The page in the project.

## Process
1. `bun run check` and `bun run lint`: clean. `lint` names the rule, the line and what to write instead.
2. Open it at 1280 and 390 px, light and dark, and look at each picture. What is seen first is what the page is for; equal things
   line up; nothing is cut without a way to read it; nothing scrolls sideways; no `undefined`, no `null`.
3. Hard rows, while the data lives in the browser: a name of 60 characters without a space, one of 120 with, every optional field empty,
   the largest amount, no row, one row, more than a page of rows; German; 320 px wide; 200 percent zoom. A fault of the page is
   fixed here. A fault of a piece is reported to govengers/ui, not worked around in the page.
4. Walk through the page's job once with the keyboard, what it offers of this: find, open, change, create, hand over and take back with Undo, delete (cancel
   once, then confirm: that has no Undo) and see where the focus goes. Escape closes what is open; the address leads back to the same view after a reload.
5. Open the page before it in the product beside this one: same place of title and actions, same density, same words for the same thing.
6. The card names laws: read their review questions and answer them for this page.

## Output
```
check, lint: clean
seen: 1280 and 390, light and dark: <found and fixed|nothing>
hard rows: <what broke|nothing>   walked: <the job, step by step>
```

## Completion
Report the route, the recipe or the exception, what was seen, what still needs the server. Then proceed to `06-learn`.
