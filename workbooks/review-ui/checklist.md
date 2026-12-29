# Checklist: judging and building a view

One list for who builds and who reviews. A view is a page, a piece in use, an open overlay or a state. Cite items by
their number ("A7, B12"). `DESIGN.md` of the project wins over every line here.

## How to use it

1. Open the picture before the code. Three lines first: what the eye meets; "here a person is ___, and the next thing they
   do is ___"; what looks wrong. The first impression comes only once.
2. Shrink the picture to a quarter: one thing must still lead, and it must be the thing from line 1.
3. A, then B to D, then the code, E. Read what scripts say last: "nothing found" proves little.
4. Look at 1280 and 390 px, light and dark; 320 px for overflow. States: loading, empty, filtered to nothing, error, one
   row, many rows, the longest text, focus by real Tab, every overlay open.
5. A finding names the element by role and name, says what the person experiences and gives the fix with a value. One cause
   is one finding, at most eight per view. "I would have done it differently" is dropped.
6. Fix in this order: delete it; the native element; a piece or token that exists; the value; only then add. Every pass
   names one thing it removed.
7. An exception is one line in the code or in `DESIGN.md`: item, reason. "It looks better" is none.

## A. From the picture alone

Yes is a fault. A1 to A13 are at least MAJOR.

- A1  A coloured stripe on the top or side of a card, row, banner or menu entry?
- A2  A small label above a heading?
- A3  01, 02, 03 where nothing happens in that order?
- A4  A row of pills or chips that cannot be pressed or removed?
- A5  Anything glowing, blurred like glass, grained, tilted, or filled with gradient text?
- A6  An emoji, arrow character or bullet used as an icon?
- A7  Three or more cards built the same way: icon, title, line of text?
- A8  A row of equal figure tiles where none leads, or tiles that are mostly empty?
- A9  A card in a card, a bordered box in a bordered box? A table's frame inside a card counts.
- A10 A card at rest with both a border and a soft shadow?
- A11 Colour where nothing is an action, a selection or a state?
- A12 Content that reads as made up: "Acme", "John Doe", lorem ipsum, every amount ending in 00, "Item 1"?
- A13 A slogan where the product should speak (seamless, powerful, effortless)?
- A14 Text in tracked capitals, table heads and groups of a navigation included?
- A15 The same badge on almost every row? The normal case stays plain.
- A16 One status told twice in one place: dot and word and tint?
- A17 A live mark or a pulse on something that is not live?
- A18 The same number twice on the screen: tab count, "120 customers", foot of the table?
- A19 A subtitle that says the title again, or explains what the screen plainly shows?
- A20 Facts strung together with dots or slashes instead of being placed?
- A21 An arrow glued to the text of a link or Button?
- A22 Every icon in its own tinted tile, or icons of one list in three hues?
- A23 A sparkline, ring or chart that answers no question on this screen?
- A24 A second hue whose meaning you cannot name in three words?
- A25 More than seven rules or borders outside a table?
- A26 Everything the same size and weight, or everything centred?
- A27 A third of the first screen empty to no purpose, or no place to rest?
- A28 Fake window chrome, a drawn phone, a sparkle icon for "AI"?
- A29 Put another product's name on it: does nothing look wrong? Then the view has no decision of its own.

## B. Craft

### Hierarchy
- B1  One element leads by size, weight or space, the one the job needs. Second and third level differ by weight and ink, not
      by colour. At least one step is 1.25 times the next.
- B2  Order says what matters first: position, then grouping, weight and size, icon, grey, hue last.
- B3  One primary Button per view. A destructive action does not stand beside it without space.
- B4  One figure leads, with its change and its period; at most three support it. A figure without either goes.

### Type
- B5  One family, or two that are plainly different; three weights at most; sizes only from `--ui-text-*`.
- B6  Body 14 to 16 px, nothing a person must read under 12, inputs 16 px on touch.
- B7  Line height 1.5 for prose, 1.4 for anything of three lines, 1.2 to 1.3 for headings.
- B8  Prose 60 to 75 characters wide (`--ui-content-max`); tables and boards take the width they need.
- B9  Headings two lines at most, three on a phone, no single word on the last.
- B10 Figures that stand under each other or change have one width, stand to the right, have the same decimals and their unit
      once in the head. Text stands to the left. Figures take the look's `--ui-font-figures`, which may be a monospaced face;
      words in one only where they are code, ids or keys.

### Space
- B11 Space inside a group is at most half the space between groups. No screen has one gap everywhere.
- B12 A heading is nearer to what it heads than to what stands above it, about 1 to 2.
- B13 Padding even on all sides, 16 px at least, 12 in dense rows.
- B14 Four edges agree down the whole view: text, box, icon column, trailing. Fix it in the shared padding, never by a nudge.
- B15 Controls in one row have one height and one centre line.
- B16 The last row of a grid does not hold one lonely tile.

### Colour and depth
- B17 Greys carry about nine tenths. The accent marks action, selection and state.
- B18 Two hues at most beside the greys, states and chart series apart.
- B19 Red, amber, green mean bad, attention, good, nothing else. An arrow shows direction, colour judgement: cost going up is an
      up arrow in red. In progress is `--ui-info`, not the accent.
- B20 One way to lift a surface per view: space, then a hairline, then a tinted ground, then a card.
- B21 Nested corners: inner radius = outer less the distance. Pills only for small controls and tags.
- B22 Dark is drawn, not inverted: raised means lighter, no glow, same sizes and borders.

### Density, icons, charts, phone
- B23 Rows 36 to 40 px compact, 44 to 52 comfortable, held through the view. At 1280 x 800 the view's one job needs no
      scrolling.
- B24 One icon family, 16, 20 or 24 px. An icon that adds nothing to its word goes. Same meaning, same icon.
- B25 The chart fits the question: a line from four points and up to six series; bars up to 15, sorted, from zero; shares as one
      stacked bar; a ranking as `BarList`. Up to four series are named at the line. A chart with data to read has its table.
- B26 On a phone the view is rebuilt, not squeezed: a row's key figure stays at its end, actions are in reach of the thumb,
      nothing scrolls sideways but a table or board that shows a cut column.
- B27 Long names wrap, or are cut with a tooltip that also works by focus. Ids are cut in the middle. Badges never wrap.

## C. Interaction and motion

- C1  Every control works or is not there. No dead link, no "coming soon".
- C2  Rest, hover, focus, active, disabled, busy, error, and selected where it applies. Hovered, selected and focused rows are
      told apart at a glance in both themes.
- C3  Hover changes colour only; the box under the pointer keeps its place.
- C4  Focus ring 3:1, never behind a sticky bar. Checked with real Tab presses.
- C5  Targets 44 px on touch, 24 at least with a pointer. If a row opens, all of it does.
- C6  Actions that appear on hover also appear on focus and stand visibly on touch. Their space is reserved.
- C7  Submit stays enabled, runs once, keeps its width and focus while busy, says at the field what went wrong.
- C8  Undo where it is possible. A dialog only where it is not, and it names act and object: "Void invoice 2026-0417".
- C9  Loading: nothing for `--ui-loading-delay`, then a skeleton in the shape of the result. Old data stays while new loads.
- C10 The address holds tab, filter, sort, page and open record. Reload and Back bring the same view.
- C11 The main path works by keyboard alone; closing gives focus back.
- C12 Everything that drags also has a menu or keys.
- C13 Unsaved input survives an error, a closed panel and a lost connection, or the person is asked.
- C14 Nothing needed is only in a tooltip.
- C15 Motion explains one thing: origin, place, result or progress. It is in the pieces already; a page adds none.
- C16 Instant, always: anything by shortcut or a hundred times a day, focus rings, first paint, content in place of a
      skeleton, ticking values, a change of theme.
- C17 It can be interrupted, and ends in the last state asked for. Nothing above 400 ms.
- C18 A push from the server never replays an entrance. A loop exists only while work runs.
- C19 Reduced motion keeps colour and fades, drops travel and scale, and loses no information.

## D. Content

- D1  Names, places, amounts and dates are specific and add up: lines to totals, totals to the start page, net plus tax to
      gross, states to dates. Checked by adding, not by reading.
- D2  The same people, customers and numbers on every view.
- D3  Mixed lengths: a name of 40 characters beside one of four; 0, 1 and 1,284; a negative; an empty field; a page and one more.
- D4  The words of the trade: Draft, Sent, Paid, Overdue; Goods received; Running, Idle, Needs you.
- D5  Sentence case. A Button is verb and object and keeps its word: "Send invoice", then "Invoice sent". Not "Submit", "OK".
- D6  An error says what failed and what to do next. An empty state says what will stand here and gives one action. A filter
      without result names the filter and offers to clear it.
- D7  No "Oops", "Are you sure", "successfully", "simply". No text that explains the design.
- D8  Dates and numbers by the language of the person. Relative time turns into a date after a week. The same decimals in a
      column.

## E. Code

- E1  Only `var(--ui-*)` for colour, size, radius, shadow and time. `ui-lint` says it.
- E2  Native first: `button`, `a`, `dialog`, `details`, the types of `input`. What only a pointer can use (a `div` in place of a
      button or a link) is a BLOCKER; a box that hears the presses of the links and buttons in it is none.
- E3  Every control has a name; headings do not skip; `aria-current`, `aria-sort`, live regions where things change;
      `data-page`, `data-action` equal to the call, `name` on fields.
- E4  Overflow: `min-width: 0` on flex children with text, `minmax(0, 1fr)` instead of a bare `1fr`. `overflow: hidden` on a
      parent is not a fix.
- E5  `dvh` or `svh`, safe-area insets on fixed bars, `overscroll-behavior: contain` in panels.
- E6  `outline: none` only where another focus style stands in the same rule. What is closed but mounted is `inert`.
- E7  Timers, observers and listeners end on unmount.
- E8  One screen per file, about 200 lines; a longer one is split by job.
- E9  No new dependency without its reason written down.
- E10 Props, slots and events are those of the piece's page. An invented one is a BLOCKER: Vue ignores it without a word.

## F. Verdict

The lower of the two judgements, eye and code, counts. One BLOCKER caps a view at 1, one MAJOR at 2.

- **0 Broken.** The job cannot be done: an error, cut content, a dead main action, unreadable contrast, no way by keyboard.
- **1 Generic.** It works, but an item of A defines it, or nobody decided anything. Rebuild, do not polish.
- **2 Correct.** Aligned, legible, no accident, and nothing leads. Most generated pages stop here. Not enough.
- **3 Crafted.** One thing leads, no item of A, every state is drawn, both themes and the phone are designed. The least that ships.
- **4 Reference.** Somebody would send a picture of it to a colleague. It has one decision only this product would make, and it
  is still quick on the fiftieth use. What the start page and the main working page aim at.

Written verdict: the level; the person's sentence from step 1; what leads and whether it should; findings by severity; the
one thing removed; what was not looked at (theme, width, state). "Not looked at" is never left out.
