---
name: Choosing a look
tier: pattern
line: Which look for which product, and the pages and fonts that go with it
intent: [theme, brand, preset, visual style, look, different design, new project look, avoid the same look, variety between projects]
uses: [BrandPanel, LoginPage, Dashboard, FigureDashboard, MosaicDashboard, WatchDashboard, ListPage, Directory, AppShell]
livewire: false
status: ready
---

# Choosing a look

Every project keeps one look on all its pages, and two projects need not share it. A look is a
preset plus the recipes that suit it. The site compares them on one running application (`/looks`);
the page of each look (`/looks/<preset>`) says what it is for and what not, takes your own accent and
measures it, and copies the instruction for a coding agent.

## The looks

| Preset | Suits | AppShell `layout` | BrandPanel shows | Start page | Main list |
|--------|-------|-------------------|--------------------|------------|-----------|
| `neutral` | Internal tools people read and fill in all day, where nothing else should draw attention. | sidebar | none | Dashboard | ListPage |
| `soft` | Products a small team opens a few times a day: few things at once, said in whole sentences. | sidebar | round tiles | MosaicDashboard | ListPage |
| `paper` | Hospitality, services and documents: warm, calm, one sheet to read at a time. | top | herringbone | FigureDashboard | ListPage |
| `slate` | Technical products and consoles, where many rows and several panes are in view at once. | bar | signals | WatchDashboard with `arrange="panes"` | ListPage |
| `ledger` | Finance, law and administration: columns that add up, ruled like an account book. | top | account book | FigureDashboard with `arrange="account"` | ListPage |
| `signal` | Workshops, warehouses and events: read from a step away, pressed with gloves on. | tiles | loading bays | MosaicDashboard with `arrange="next"` | ListPage |
| `harbour` | Operations, dispatch and monitoring: open all day, what waits for somebody comes first. | sidebar | depth lines | WatchDashboard | ListPage |
| `orchard` | Clubs, communities and shops, where people look for a face or a place. | top | planting plan | MosaicDashboard with `pictures` | Directory |

`signal` has four rules, and a page of yours keeps them: a strong line of 2 px stands around what can be pressed and
around nothing else; only headings, the figure that leads and what can be pressed are set in the condensed bold face; yellow says "here"
or "press this", never "attention" (that is orange), so what is only a number, at an area or at the bell, is white; and a
state is a sign, solid in its colour, so colour stands nowhere else and what is normal has none. What the application
itself says, a Banner, a Toast, a lost connection, the head of a Dialog, is a black board. Its start page is
`<MosaicDashboard arrange="next" />`: one job at a time, the name to be read from a step away and one yellow Button. Its rows are high and its letters large; in
`data-density="compact"` it holds as many rows as the others and still reads as a sign.

`soft` keeps colour for messages: late, paid, running, somebody's face. The brand's colour goes into the one block of
ink (`--ui-chrome`), not into Buttons and links. A page has one such block at most. The line under a title is as large
as the title, so it says something new ("€7,091.05 is still to come in") and never the count that stands at the tab.
A white pill in the navigation, a row of tabs or a segment means "you are here". By night the one in the navigation
stays white and the others are grey, because white is the primary Button there.

`harbour` keeps orange for one message, somebody is needed: the number at an area, a Badge of the tone `warning`.
Give it to no chart, no Button and no decoration; a brand that is orange itself takes another look. Start with the
`WatchDashboard` and with clock times, not with a figure. Its navy holds what one glances at, the areas at the side and
the strip of the last hours along the foot, and the head of what was opened, a Dialog or a Sheet; work never stands on it. In a list only the rows are plates: the names of
columns and groups lie on the page, so put no box around a table.

`slate` is a frame with panes in it. Whatever stands right under a `Page` becomes a pane that touches the next one, and below the
last one the frame comes out, so end a page where its content ends and fill nothing up. Give the `WatchDashboard`
`arrange="panes"`. Rows are short and there are many of them, so say things in one line; two lines only where a reason has to be
read. Violet is for what one presses or has chosen and fills no region; amounts, dates and ages are the only text in the
numerals of the mono (`align: 'end'` or `figures: true` on a column).

`orchard` gives each of its two colours one meaning: plum is what one presses, leaf green what one has chosen, an area, a
tab, a row, a tick. A page never uses the green for "good"; that is the pine of `success`. The look lives from
pictures: customers, members and houses get a face or a photograph before the first one is shown to anybody. Its start
page takes them too, `<MosaicDashboard pictures />`: the work of the day as the places it goes to, on the page itself, so
that plum stays the frame around the page and the one Button. So does the page of a customer, `<DetailPage pictures />`:
who opened a card of the `Directory` finds the picture again.

`ledger` has one rule for everything: what can be pressed has a box, what can be written on is a line, the rest stands
between rules. So a page of yours gets no box around a group and no ground behind a section (a `Card` is one already).
Every number is written in the serif, in a sentence, too: the sans has no figures here. Amounts stand at the end of
their row, behind one double line, and a list of amounts ends with its sum (`total-<key>` on
[Table](../ui/Table/Table.md), `whole` on [BarList](../ui/BarList/BarList.md)). A list you draw yourself takes that line from
`--ui-table-figure-rule`.
A figure at the head of a page leads to the list it was added up from. Its start page is the book lying open,
`<FigureDashboard arrange="account" />`: a line for each month, and the figure as their sum. `paper` keeps the line of the
same page, one curve to be taken in at a glance.

`neutral` is a printed form and a blue pen. The page, the areas at its side and the list are one white sheet, so nothing
gets a ground of its own; the areas are words without icons. Blue is what one presses, a Button and a name that leads
somewhere alike, and where one is. A page of yours therefore puts blue on nothing that only tells, and draws a line
before it draws a box.

## Not when

| Preset | It is the wrong one when | Take |
|--------|---------------------------|------|
| `neutral` | The product has to be remembered by people who see it once. | `soft` |
| `soft` | Tables with many columns are open all day, or charts are the work: the room between things costs rows, and colour is kept for messages. | `neutral` |
| `paper` | Tables need every column the screen has, or many states have to be told apart at a glance. | `harbour` |
| `slate` | People come now and then, or read long texts: it is dense, and nothing in it welcomes them. | `neutral` |
| `ledger` | Nothing on it is counted or added up, or it lives from pictures and faces: the rules then part empty sheets. | `orchard` |
| `signal` | People sit in front of it for hours and read text. | `neutral` |
| `harbour` | Nothing on it is ever late or waiting: then the watch has nothing to say. | `ledger` |
| `orchard` | Long tables all day, money or law: the round shapes take room and weight from the figures. | `ledger` |

`paper` sets the head of a page in the margin, where it stays while the page scrolls. For that the shell is `top`, at
least 78rem wide and without a dock; else the head stands above the page, as in every look.

## Choose

1. The human named a look: keep it. Else take the one whose "Suits" fits the audience, not the one that looks newest.
2. Two fit alike: ask the person, and say what each starts with. One house with two products takes two looks, so that they can be told apart.
3. Take the whole row. Swap a recipe only for a reason in the content: one leading number is a
   `FigureDashboard`, work that is done right there with unlike things beside it a `MosaicDashboard`,
   one figure and what waits a `Dashboard`, what is late or stuck a `WatchDashboard`; records known by
   a face, a picture or their first letter a `Directory`, records compared a `ListPage`.
4. Make it the project's own: a brand's colour goes into every token that wears the look's own, never into `--ui-accent`
   alone. "Make it yours" on the page of the look works them out and measures them; the Markdown of that page names them.
5. Write preset, recipes and overrides into `DESIGN.md`. From then on nothing changes per page.

The project has a website or a brand guide: with a checkout of govengers/ui, `workbooks/derive-brand/` in it (skill `ui-brand`) does
steps 2 to 5 from that, blends the brand with the closest look and writes the `DESIGN.md`. Without a checkout, step 4 it is.

## What a preset may change

What each token is for, and which a preset has to set, stands in [tokens](../ui/tokens.md). In short:
colours, the sidebar (`--ui-nav*`), the primary Button (`--ui-primary*`), the faces
(`--ui-font-*`, `--ui-weight-display`), radii (`--ui-radius-button` on its own), line width,
shadows, chart marks (`--ui-chart`), work in progress (`--ui-info*`), how a Table is drawn
(`--ui-table-*`: box or rules, header ground, stripes, row height), whether a Card is a box or a section of the
page (`--ui-card-box`), whether the blocks of a page stand apart or touch (`--ui-page-blocks`), whether a Badge is a tint or a stamp (`--ui-badge-*`), and the page header (`--ui-header-*`:
a band, a rule, or a place in the margin). Where the navigation stands is AppShell's `layout`, set once in
`App.vue`. Control heights go up, as in `signal`, or down for a mouse alone, as in `slate`
(`max(2rem, var(--ui-touch-floor))`): what a finger needs stays (D84).

## Fonts

Every look has its own letters, the same on every machine: `ui/fonts/<look>.css` declares them, the woff2
files and their licence (all OFL) lie in the directories beside it, and the preset names them in
`--ui-font-sans`, `--ui-font-display` and `--ui-font-mono`. Copy that file and the directories it names, and
import it before the preset; without it the system's letters show.

| Preset | Text | Headings, where they differ | Code |
|--------|------|-----------------------------|------|
| `neutral` | Hanken Grotesk | | Commit Mono |
| `soft` | SUSE | | Red Hat Mono |
| `paper` | Radio Canada | | Drafting Mono |
| `slate` | TASA Explorer | | Geist Mono, its numerals also in every figure |
| `ledger` | Epunda Sans | Ancizar Serif | Sometype Mono |
| `signal` | DINish | DINish Condensed | M PLUS 1 Code |
| `harbour` | Asap | Ysabeau Office | Sometype Mono |
| `orchard` | Figtree | M PLUS Rounded 1c | M PLUS 1 Code |

Only what a page shows is loaded. A brand's own face replaces the name in the token and gets a file like these:

- `font-display: swap`, and a preload for the text face only.
- The Latin file last, when a family has two: both hold the space, the later rule wins, and the other loads only for a
  name that needs it.
- A local fallback with `size-adjust` and the ascent and descent overrides, one rule for the regular and one for the
  bold local face. The text then keeps its place when the file arrives.
- Figures nobody can use (a nought like the letter O) come from another face of the look: a rule of the same family with
  its file, `unicode-range: U+30-39` and a `size-adjust`, and a Latin range without them (`ui/fonts/ledger.css`).
- `ascent-override` on the face itself, if capitals do not stand in the middle of a Button.
- Test it with "1111 8888" (one width?), "Il1 O0" and "ąćęłńśźż čďěňřšťž". Accents beside their letters mean that the Latin
  file holds combining marks without places for them: cut them out of the file, a `unicode-range` does not help.

## Sign-in with a panel

```vue
<LoginPage v-bind="page">
  <template #aside="{ shape }"><BrandPanel :shape="shape" :name="t('auth.app')" :line="t('auth.line')" /></template>
</LoginPage>
```

The page asks for the panel twice, beside the form and as a band over it on a phone, and shows the one that fits.
`neutral` has no drawing: without the `aside` the form stands alone under the name. In any look a photograph of what the
company does takes its place in BrandPanel's `image`; in `soft` one in greys, which is a tile of its own over the words.
