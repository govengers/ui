## Interface (govengers/ui)

The interface is made of copies from govengers/ui in `src/ui/`: Vue 3 and CSS custom properties, no component library, no Tailwind. A copy belongs to this
project. `DESIGN.md` is the contract of the look; read it before any page. A task has a workbook with its steps; read its `CONTEXT.md` and the stage you are
in, nothing else.

| Task | Begin with |
|------|------------|
| a new page, "build the customers list" (`ui-page`) | `docs/ui/workbooks/build-page/CONTEXT.md` |
| a piece, "I need a file upload", a newer version of one (`ui-copy`) | `docs/ui/workbooks/copy-piece/CONTEXT.md` |
| judging pages, the interface part of a pull request (`ui-review`) | `docs/ui/workbooks/review-ui/CONTEXT.md` |
| what somebody spoke into the application or wrote in it, "work through my feedback" (`ui-feedback`) | `docs/ui/workbooks/work-through-feedback/CONTEXT.md` |
| another look | `docs/ui/workbooks/design-direction/CONTEXT.md` |
| a website or a brand guide to follow | `workbooks/derive-brand/` in a checkout of https://github.com/govengers/ui, its scripts do the measuring |
| a small change to a page | `DESIGN.md`, the page, and for the piece you touch https://govengers.github.io/ui/ui/<Name>.md, for a block `ui/blocks/<Name>.md` |

1. A new page follows a recipe of `DESIGN.md`, or gets a line under "Exceptions" there first.
2. A piece is copied (`bun copy.ts <Name>`, fetched with `curl -fsSO https://govengers.github.io/ui/copy.ts`) before one is written. One that has to be written stands in
   `src/ui/<Name>/`, in the same manner, with a line in `src/ui/INDEX.md`.
3. Colours, distances, sizes, times: `var(--ui-*)`. `bun run lint` names what is not.
4. Data comes through `@/api/api`: a piece gets its reads and calls as props, what a page needs beside them it reads with `useLive`, `useLiveList` and
   `useLiveConnection` from `@/api/vue`, never with a `fetch` of its own. Loading is `!error && loading`. While there is `src/mock/`, the data and its calls are written in `src/mock/data.ts`.
5. Texts stand in the `messages.ts` of the page's folder, those of the pieces in `src/ui/messages.ts`.
6. Feedback is a standard part: everybody sends it from the menu of the account, and what they sent is read and worked through at `/feedback`. It stays unless somebody asks for it to go; then
   `users: false` in `src/feedback.ts` switches all of it off. Its server side: https://govengers.github.io/ui/patterns/feedback-from-users.md.
   So is the commentary for whoever builds this: under `bun run dev` a microphone at the side records what they say and what they point at. It lands in
   `.feedback/`, `bun run commentary` writes it down, `docs/ui/workbooks/work-through-feedback/` works it off. `commentary` in `src/feedback.ts` says who
   sees it: `'dev'` (nobody in production), `'admins'`, `false`. A deployed development system counts as production until its server writes
   `<meta name="stage" content="dev">` into `index.html`.
7. Done means: `bun run check`, `bun run lint`, and the page looked at in light and dark at 1280 and 390 pixels.
