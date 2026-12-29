# TODO

What nobody has tried yet, the faults that are known, and ideas: one line each, with the day it was seen. Whoever settles one takes its line out.

## Not tried yet

- 29.12.2026 Safari on a Mac or an iPhone, and Firefox, Chrome and Edge on Windows. Every demo and sample was opened in the Linux builds of Chromium, WebKit and Firefox. The contrast themes of Windows were emulated in Chromium.
- 29.12.2026 A real phone: its keyboard over Dialog, Sheet and Composer, the safe areas, dragging and SwipeRow with a finger. Touch was emulated, the swipe in Chromium only.
- 18.11.2026 A screen reader. Names, roles and live regions were read in the DOM. Worth hearing first: AgentDock (one polite region, D109), Combobox, Table, Chart, Lanes, a drag by keys on Board.
- 29.12.2026 Paper. The print styles were looked at as PDF files from Chromium, on no printer and from no other browser.
- 23.12.2026 What a script cannot type: an IME (Combobox, Composer), a password manager (LoginForm), a paste from a real spreadsheet (LineItems), a file dragged from the desktop (FileUpload).
- 29.12.2026 Arabic and Hebrew. Pages from right to left were looked at with English and German words.
- 29.12.2026 A real livewire server. Demos, samples and new projects run on the one in the browser, the sign-in of `templates/project` ran against a stand-in.
- 29.12.2026 `bunx skills add` and shadcn's CLI on the published files, and the scripts that need a browser (`look`, `touch-probe`, `brand-read`) on Linux and Windows.

## Known faults

- 23.12.2026 Table in WebKit: once rows have slid, a row that comes in above the screen pushes the one being read down by its height (D118), and a page that was reloaded scrolled a little jumps to its top as the rows take the place of the placeholders. Chromium and Firefox hold both.
- 29.12.2026 A part with `dir="ltr"` in a page from right to left can be drawn wrongly: a Switch that is on loses its thumb. About 40 files ask for `[dir="rtl"]` on any ancestor; one inherited sign in `ui/base.css` could answer for all.
- 29.12.2026 LiveForm: of two people who save in the same moment the later one wins, and nobody is asked. It needs a revision in the call, which livewire does not have.
- 29.12.2026 `ui/changed.ts`: what somebody else changes while a call of one's own runs, 10 s at most, is tinted as one's own. livewire does not say whose change a push is.
- 29.12.2026 With reduced motion what a `TransitionGroup` moves still stands at its old place for one frame, because `--ui-duration-move` is 0.01 ms and not nothing: folding the column of AppShell shows the rows of a table beside their heads for that frame.
- 29.12.2026 AgentDock on a phone: the conversation comes in with nothing in it, its messages stand there only when the panel is almost at its place, about 130 ms later.
- 29.12.2026 Lathwork, Issues: when the issue beside the board is closed, its place is empty for about 70 ms before the columns take it. The list is laid out only when the record has left; laid out under the fading record, the words of both stand over each other for three frames.
- 29.12.2026 ApprovalRoute: what a page has under the list goes up in one frame when a line of it goes, while the people in it slide there. `v-within` (`ui/rows.ts`) could take it along.
- 29.12.2026 Board: a card one has just written takes the place of the one that waited for the server, and what is under it, then still a few px from its place, begins its way anew: about 350 ms in all.
- 29.12.2026 Lanes, LoadGrid and RecurrenceField go by the width of the screen and not of their own box, so in a narrow pane on a wide screen they keep their wide form. D156 names the others.
- 29.12.2026 AppShell makes `navList` and `navFooter` anew when a window passes from phone to tablet width: text typed into a field there is lost.
- 29.12.2026 `useSubmit` and Field: what is found on sending reaches a Field only where the page hands it `errors`. A page that forgets one says nothing at that field. A Field could take it by itself, with a way for `clear()` to take it back.
- 29.12.2026 LoadGrid: a short thing has no number where neither its neighbours nor the free strip has room to give, and those of all of them do not fit behind the line either. A press on the sum of the cell lists it by name.
- 29.12.2026 A `<TransitionGroup name="ui-list">` at the foot of a page: when the page gets shorter for another reason all its rows slide, for Vue compares their places in the window. `v-within` (`ui/rows.ts`) ends that, and lets what stands under the list go with its rows; BarList and Activity could take it.
- 29.12.2026 Table without a toolbar, or on a phone: the bar of the ticked rows stands under the rows and keeps its room until it has faded, so what stands under the table jumps up by its height after a payment, as it jumps down at the first tick. In ItemList the bar gives up its room at once and the list takes what is below along (`roomOf`).
- 29.12.2026 NavList: each change of the page makes its `<TransitionGroup>` ask for the style of an entry, and the browser lays out the whole new page for that before it is drawn: about 100 ms on a busy machine in slate. Only a list whose entries changed would have to ask.
- 29.12.2026 Chart: at 320 px some dates under the plot stand under 5 px apart in slate and orchard, and in orchard two of them touch. From 360 px on they do not.
- 29.12.2026 Toast on a phone: one that stays covers the last controls of a page without a bar at its foot, unless they say `data-toasts-above`. The host could give the page that much room.
- 29.12.2026 Table, FilterBar and Board make every browser report "ResizeObserver loop completed with undelivered notifications" when the window changes its width. Nothing is drawn wrongly, but a tool that collects errors shows it.
- 29.12.2026 "Make it yours" in Signal: a colour as dark as its black board leaves of the main button there only the words. They can be read, so no check fails; none of them measures the ground of a Button against what it lies on.
- 18.11.2026 The example text in a disabled field is hard to read in the light looks (`--ui-disabled-ink` on `--ui-sunk`, 2.3 to 3.1:1). WCAG asks nothing of it, and a value in such a field has 4.5:1.
- 29.12.2026 The pipeline sees no layout: jsdom has none. A page that is too wide, cut text and small targets are found by `just look` and `just touch-probe`, which somebody has to run.
- 29.12.2026 The order page of the starter application on a phone: while an order loads, the head keeps no room for its buttons, and what is under them drops 52 px when they come. Which buttons there are depends on the status, which nobody knows yet; the customer's page keeps that room.
- 29.12.2026 Lathwork, Issues: each tab makes the board or the list anew (`:key`), so it stands empty for about 130 ms at every press. Both read their issues themselves; what they show would have to follow the rows and not the tab, as `of` of SearchTable does it for a table.
- 29.12.2026 The starter application on a phone: the sentence over the tabs of Orders has two lines on All and one on Unpaid, so the tabs move up under the finger that pressed one.
- 29.12.2026 `just look`, `just look-distance` and `just touch-probe` hand their flags to a shell a second time (`{{ args }}`), so a selector with quotes or brackets breaks. `[positional-arguments]` with `"$@"` would keep them; until then `bun scripts/look.ts`.
- 29.12.2026 `just demo` says at every start that a future Vite wants file endings in the imports that lead from `demo/vite.config.ts` (`scripts/pieces/`, `scripts/contract.ts` and what they read). What a project gets has them.
- 29.12.2026 PaneFoot lifts the toasts for a button of middle size (`--ui-toast-lift`); over a large one they keep 7 px.
- 29.12.2026 ItemList gives a title its third line in a list under 24rem, meant for a phone. A list over the whole width of one with 390 px has 24.4rem and stays at two.

## Ideas

- 29.12.2026 Saved views: the filters, order and columns of a list under a name. Today a bookmark of the address keeps the filters and the order.
- 29.12.2026 FileUpload that goes on where it was cut off. Today a closed tab loses what is on its way, and the browser asks first.
- 23.12.2026 AgentCursor could ask before a `fill` in a field that saves on change. It never does (D27), and the card tells a plan to `pause` there.
- 29.12.2026 The site in German. The pieces and the samples speak it.
- 29.12.2026 Shorter files: 50 have more than 300 lines, texts, styles, demos and tests not counted. The longest are `ui/drag.ts` (867), `Lanes.vue` (644) and `Board.vue` (598).
- 29.12.2026 `just look` takes still pictures. Three more commands would find what it cannot: one that films a press frame by frame, one that walks the tour of every sample in every look, one that holds each control and compares the pictures.
