# Stage 03: fix

## Input
"Quick" of `tasks.md`.

## Process
1. One after the other, or side by side by several agents where the files are not the same. What touches a shared piece comes first and alone.
2. The picture of the moment is how it was. Do the task the way the project does such things: `ui-page` for a page with an address of its own (a part of a page that is there needs only its pieces), `ui-copy` for a piece that is missing, tokens for what is
   seen, `data-page` and `data-action` where something new is pressed. In the collection itself: `maintain-collection`, with the card.
3. Look at it in the running application, at the address where it was said, in light and dark, wide and at 390 px. Wait for the new words or the new part on
   the page before you take the picture: right after a save it is still the page from before. The dev server shows it to whoever spoke at the same moment, so
   leave no page broken between two saves for longer than an edit takes.
4. It turns out larger than it looked (step 3 of `02-cut`): put back what is half done, move the task to "Larger" with what you found, go on with the next.
5. `bun run check` and `bun run lint` after each; its tests where it has some. Then one commit for the task, `<page or piece>: <what>`, so that each can be taken back alone, unless a rule of
   the project says that the human commits; and the tick in `tasks.md`.

## Output
`tasks.md` with its ticks; a commit for each.

## Completion
Every quick task has a tick or has moved. Proceed to `04-hand-over`.
