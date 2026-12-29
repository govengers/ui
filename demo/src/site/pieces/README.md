# The gallery and the page of a piece

`/components` and `/ui/Button` are made from the card, the code and the demo of each piece while the site is
built (`scripts/pieces/`). Nothing about a piece is written here a second time.

## What a card and a demo give the site

| In the repository | On the site |
|---|---|
| `line`, `intent`, `group` | the tile, what typing finds it by, the list beside it |
| the first `<section>` of the demo | the picture everywhere and the stage; the component in it with the most props is the one the controls change |
| each further `<section>`, its `<h2>` | an example with its own code: only the imports, the script and the CSS it uses |
| Props | the table, and a control per enum, boolean, number, text and icon name |
| "When to use it", "Use something else when" | the decision, with a live picture of each piece named there |
| Gotchas | "Good to know"; each is read by its first statement, up to the first full stop or colon |
| Motion | the button that plays it again, and "Slowly" |
| what the code imports | the files to copy with their sizes |

- **Something that opens** (`group: Overlays`, Menu, CommandPalette) is shown open: the stage and the pictures press
  the first button with `aria-haspopup`, else the first button of the first section (`behind` in `scripts/pieces/data.ts`).
  Up to 48rem a long list opens as a sheet from the bottom: there the stage is as high as the screen of a phone (`opens`).
- **A panel that finds too little room** in the frame, under its trigger and over it, makes the frame grow; the example stays where it stands
  (`makeRoom` in `StageDocument.vue`), and so does a sheet from the bottom that would scroll. No piece has to be named for that.
- **A picture starts again** when the button of a panel comes back into sight: out of sight the panel had closed, and in a
  picture nobody can press (`comeBack` in `StageDocument.vue`).
- **A form that says how wide it may be** (`max-width`, with a field in it) gets that on the stage, as in an application.
  Anything else is as wide as its words and stands in the middle (`room.ts`).
- **Something wide** gets two columns and the full stage, or half a row beside another wide one where a group has no
  narrow one left for the third column (`gallery.ts`). It is known by `container-type: inline-size` in its CSS, by
  its tier (pages) or by its name in the short list `known` in the same file.
- **Something that acts on the whole document** as it starts (a tour, a layer over the page) stands in the list
  `always` there and gets a document of its own; so does an example that calls `useShortcuts` without a `scope`,
  or two of them would hear one key. The other examples of the piece stand in the page.

## How it works

| File | What |
|---|---|
| `GalleryPage`, `PieceTile`, `Preview` | the pictures: live, `inert`, made one after the other in idle time when they come near the screen; `gallery.ts` orders wide and narrow ones into full rows |
| `PiecePage` | the page, in the order of a decision; `PlayGround` is the stage with controls and code |
| `PieceStage` | the frame and what can be turned; `StageDocument` is the document inside, `stage-frame.ts` what the two say to each other |
| `code.ts`, `code.css` | the code the controls write; colours of the look for the seven classes the build gives out |
| `own-router.ts`, `quiet.ts` | a demo never changes the address, the focus or the scroll position of the site |
| `LedTo` | a link of an example opens nothing here: it says which address it opens in an application, under the example, under the stage, and alone |
| `stage.ts`, `WholeDemo` | `?bare=1`: a demo without the site, whole or one example (`&example=0`), for the scripts that take pictures |
