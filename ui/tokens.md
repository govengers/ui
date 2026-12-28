---
name: tokens
tier: primitive
group: Modules
line: What each design token is for, what a look must set, and the shared movements and letters
intent: [colour, theme, spacing, font, radius, shadow, animation, css variables, custom properties, brand colours, typography]
uses: []
livewire: false
status: ready
laws: [law-of-similarity, aesthetic-usability-effect]
---

# tokens

Every colour, length, letter and time is a custom property `--ui-*`. `ui/tokens.css` gives each a value, a preset
gives some another, a piece only reads them. Read this card instead of the CSS. Pick by purpose, never by the colour
that happens to match: the next look changes it.

Import order: `tokens.css`, `base.css`, `motion.css`, `fonts/<look>.css`, `presets/<look>.css`.

## When to use it

- You write or change CSS in a piece or a page and need a colour, a distance, a size or a time.
- You make a look for a product: see "What a look sets".
- Something has to move: see "Movements".

## Use something else when

- You choose between the shipped looks: [Choosing a look](../patterns/choosing-a-look.md).
- You wonder whether it should move at all: [Showing a change](../patterns/showing-a-change.md).
- You switch between light and dark: [theme](theme.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `tokens.css` | to add a token or change a default: read | the values, and the reason beside the unusual ones |
| `motion.css` | to give a piece one of the movements: skim | the hooks of each class |
| one file of `presets/` | to make a look: read | the shape of a preset |

Do not load:

| Skip | Why |
|------|-----|
| the other presets, `fonts/` | one look per project |
| the CSS of the pieces | they read these tokens; what each one offers stands on its card |

## Grounds

From the page upwards. Text on any of them is an ink token.

| Token | For |
|-------|-----|
| `--ui-bg` | the page |
| `--ui-surface` | a card, a table, a field: what lies on the page |
| `--ui-surface-2` | a hovered row or item, a quiet block inside a surface, a field that is not available |
| `--ui-surface-3` | the same, pressed |
| `--ui-sunk` | lower than the page: a well, a code block |
| `--ui-raised`, `--ui-raised-line` | what floats over the page (Popover, Menu, Dialog, Sheet, Toast) and its line. Lighter than the surface in dark themes, where no shadow shows |
| `--ui-selected`, `--ui-on-selected` | a chosen row, option or item. Never the hover ground |
| `--ui-chrome`, `--ui-on-chrome` | the dark parts of the shell: top bar, brand panel, tooltip |
| `--ui-brand-pattern`, `--ui-brand-mark` | the drawing of the look on a `BrandPanel` and its colour, 3:1 on the chrome. The first is a value for `mask`: an SVG tile as a data URI, painted where it is black, with place and repeat |
| `--ui-brand-edge` | over how much of its start the drawing comes out of the ground beside words; `0px` for solid marks |
| `--ui-scrim` | over the page, behind a Dialog or Sheet |
| `--ui-track` | the empty part of a bar, a ring, a meter, a slider |
| `--ui-skeleton` | a placeholder, mixed from `currentColor`: it shows on every ground |
| `--ui-paper`, `--ui-on-paper`, `--ui-paper-line`, `--ui-paper-mark` | a printed page on the screen, light in both themes; the mark is a highlighted passage |
| `--ui-text-selection` | text somebody selects |

## Ink and lines

| Token | For |
|-------|-----|
| `--ui-ink` | headings, values, what is read first |
| `--ui-ink-2` | running text beside a heading, labels |
| `--ui-muted` | what may be skipped: dates, hints, units. Still 4.5:1 |
| `--ui-placeholder` | an example inside an empty field |
| `--ui-disabled-ink`, `--ui-disabled-opacity` | what cannot be used now; the opacity for a whole control |
| `--ui-border` | around a card or a table |
| `--ui-border-strong` | around a field or a Button: 3:1 to the ground |
| `--ui-field-line-hover` | around a field under the pointer |
| `--ui-field-autofill` | a field the browser filled in, in place of its blue |
| `--ui-divider` | between two rows or two parts of one surface |

## Accent and the primary action

| Token | For |
|-------|-----|
| `--ui-accent`, `--ui-accent-hover`, `--ui-accent-active` | links and what is on: a tick, a switch, the tab line. Never the ground of a region |
| `--ui-on-accent` | text and ticks on the accent |
| `--ui-accent-soft`, `--ui-on-accent-soft` | a tint that says "this belongs to what you chose": a Badge, a drop target |
| `--ui-focus` | the focus ring |
| `--ui-primary`, `--ui-primary-hover`, `--ui-primary-active`, `--ui-on-primary` | the one primary Button of a page. The accent, unless the look gives it a colour of its own |

## States

Each state has the same parts. A state is never colour alone: a word or an icon stands beside it.

| Part | For |
|------|-----|
| `--ui-danger`, `--ui-success`, `--ui-warning`, `--ui-info` | a mark: a dot, an icon, a bar (3:1). `--ui-danger` is dark enough for text too |
| `--ui-success-ink`, `--ui-warning-ink`, `--ui-info-ink` | the state as text |
| `--ui-danger-soft`, `--ui-success-soft`, `--ui-warning-soft`, `--ui-info-soft` | a tinted ground |
| `--ui-on-danger-soft`, `--ui-on-success-soft`, `--ui-on-warning-soft`, `--ui-on-info-soft` | text on that ground |
| `--ui-danger-fill`, `--ui-danger-fill-hover`, `--ui-danger-fill-active`, `--ui-on-danger-fill` | the filled Delete button and a count that needs somebody |

`info` is work in progress. It is apart from the accent, so that "running" never looks like "chosen". The inks and
softs are mixed from the mark; a look sets the mark and is done.

## Charts

| Token | For |
|-------|-----|
| `--ui-chart` | the only series of a chart |
| `--ui-chart-quiet` | what steps back for it: the other bars beside the one that counts, a comparison |
| `--ui-chart-1`, `--ui-chart-2`, `--ui-chart-3`, `--ui-chart-4`, `--ui-chart-5`, `--ui-chart-6` | several series, in this order and tied to the thing they show. The seventh is "Other" |
| `--ui-chart-grid` | lines behind the marks |

A good or bad value takes a state, not a chart colour.

## Letters

| Token | For |
|-------|-----|
| `--ui-font-sans` | everything, unless another is named |
| `--ui-font-display`, `--ui-weight-display`, `--ui-tracking-display` | headings and the one large figure (`.ui-display`) |
| `--ui-font-figures` | right-aligned figures in a table |
| `--ui-font-mono` | code, keys, identifiers |
| `--ui-text-xs` (12 px) | dates, counts, a hint under a field |
| `--ui-text-sm` (14 px) | table cells, notes, messages, small controls |
| `--ui-text-md` (16 px) | the page; 15 px in compact density |
| `--ui-text-lg` (18 px) | the title of a card, a dialog, a sheet |
| `--ui-text-xl` (22 px) | a page title on a phone, the sign-in title |
| `--ui-text-2xl` (28 px) | a page title, the value of a status tile |
| `--ui-text-3xl` (48 px) | the one headline figure of a page |
| `--ui-weight-normal`, `--ui-weight-medium`, `--ui-weight-semibold` | text; labels and controls; titles |
| `--ui-leading`, `--ui-leading-tight` | running text; headings and lines that never wrap |
| `--ui-measure` | the widest line of running text |

Figures always have one width and stand on the line. A rule that sets `font-variant-numeric` again has to name both,
`tabular-nums lining-nums`. No tracked capitals anywhere (`ui-lint`).

## Space, shape, size

| Token | For |
|-------|-----|
| `--ui-space-1`, `--ui-space-2`, `--ui-space-3`, `--ui-space-4`, `--ui-space-5`, `--ui-space-6`, `--ui-space-8`, `--ui-space-10`, `--ui-space-12`, `--ui-space-16` | the number is quarters of 16 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Up to 2 inside a control, 3 and 4 inside a group, 6 and more between groups |
| `--ui-page-p`, `--ui-page-max`, `--ui-content-max` | the page's margin, its widest, the widest of a form or a text page |
| `--ui-radius-sm`, `--ui-radius-control`, `--ui-radius-button`, `--ui-radius-card`, `--ui-radius-badge`, `--ui-radius-pill` | by what has the corner. Inside another corner: the outer radius less the distance, `max(0px, calc(...))` |
| `--ui-badge-tint`, `--ui-badge-line` | the share of its state's colour in the ground of a Badge, and in the line of a stamp |
| `--ui-border-width` | every line around something |
| `--ui-shadow-sm` | what lies on the page: a card, the thumb of a switch |
| `--ui-shadow-md` | what hangs on a control: a menu, a list, a toast |
| `--ui-shadow-lg` | what stands over the page: a dialog, a sheet |
| `--ui-icon-sm`, `--ui-icon-md`, `--ui-icon-lg`, `--ui-icon-stroke` | 16 beside small text, 20 in controls, 24 alone; one stroke for all |
| `--ui-control-h`, `--ui-control-h-sm`, `--ui-control-h-lg`, `--ui-control-px` | the outer height of Buttons and fields, border included, and their inner margin. 44 px and more on a touch screen |
| `--ui-touch-min` | the smallest target for a finger |
| `--ui-field-text-min` | text in a field: 16 px on touch, or iOS zooms in |

## Parts a look may draw its own way

| Token | For |
|-------|-----|
| `--ui-card-ground`, `--ui-card-line`, `--ui-card-shadow`, `--ui-card-p` | a card |
| `--ui-card-box`, `--ui-card-rule` | 1 is a box; 0 is a section of the page under a rule in this colour, its words on the page's edge. A card one can press stays a box |
| `--ui-field-box` | 1 is a box; 0 leaves the line under a field, which then shows its state |
| `--ui-grid-gap`, `--ui-grid-line` | cards side by side. A gap of 1px and a line colour make panes that touch |
| `--ui-table-ground`, `--ui-table-stripe`, `--ui-table-frame`, `--ui-table-edge`, `--ui-table-radius`, `--ui-table-rule` | the table: its ground, every second row, the box around it, a strong line above and below it instead, its corner, the line between rows |
| `--ui-table-head`, `--ui-on-table-head`, `--ui-on-table-head-active`, `--ui-table-head-case`, `--ui-table-head-tracking` | its head, and the head of the sorted column |
| `--ui-table-inset`, `--ui-table-bleed`, `--ui-table-group`, `--ui-table-total`, `--ui-table-total-end` | how far the outer columns stand from its edge, how far the rows' ground reaches past their text in a Card, the ground of a group's head, the lines over and under the sums (`3px double`) |
| `--ui-table-text`, `--ui-table-row-min`, `--ui-row-py` | text size and height of a row; its Button is no higher |
| `--ui-table-figure-rule`, `--ui-table-figure-size` | the line in front of a column of figures (`3px double`), and their size to the text (a serif's are small) |
| `--ui-header-ground`, `--ui-header-pad`, `--ui-header-lift`, `--ui-header-bleed`, `--ui-header-rule` | the page header: a band of colour, or a line under it |
| `--ui-header-place`, `--ui-header-w` | `above` the page, or `beside` it in a margin this wide, where it stays while the page scrolls |
| `--ui-item-inset`, `--ui-item-radius`, `--ui-item-rule` | rows of ItemList and Tree: from edge to edge with a rule between them, or plates with corners at a distance from the edges |
| `--ui-sheet-inset` | how far a Sheet stands from the edges of the screen; with a distance it is a card with corners of its own |
| `--ui-nav`, `--ui-on-nav`, `--ui-nav-muted`, `--ui-nav-line`, `--ui-nav-focus` | the sidebar and the phone bar |
| `--ui-nav-hover`, `--ui-on-nav-hover`, `--ui-nav-current`, `--ui-on-nav-current` | an entry under the pointer, the page you are on |
| `--ui-nav-radius`, `--ui-nav-inset`, `--ui-nav-shadow`, `--ui-nav-weight` | the shape of an entry, its distance to the edge, what the current one adds |
| `--ui-nav-drop`, `--ui-nav-edge` | how far the mark of the current area goes on toward the page, and the line between the two. With the inset, `0px` and `--ui-bg` as its ground the area opens to the page |
| `--ui-nav-count`, `--ui-on-nav-count` | the number at an entry |
| `--ui-nav-signal`, `--ui-on-nav-signal` | the number at the bell on that ground, 3:1 |
| `--ui-nav-corner` | corners of the page under the top bar (`top`, phones) and over a phone's tabs: a sheet on the ground of the nav |

## Set by the shell, read by the pieces

| Token | For |
|-------|-----|
| `--ui-sticky-top`, `--ui-sticky-bottom` | where something sticky stops, under the top bar and above the phone bar. The page scrolls a focused field clear of both |
| `--ui-toast-lift` | what else toasts have to clear at the bottom, above `--ui-sticky-bottom`: a composer sets it on `<html>`. An ActionBar and the dock they clear by themselves |
| `--ui-topbar-h`, `--ui-tabbar-h`, `--ui-sidebar-w`, `--ui-sidebar-rail-w`, `--ui-tiles-w`, `--ui-dock-w` | the measures of its bars |
| `--ui-pagebar-h` | the bar with a page's title once that has scrolled away; on phones it lies over the top bar |
| `--ui-tooltip-w` | the widest tooltip |
| `--ui-z-sticky`, `--ui-z-drawer`, `--ui-z-overlay`, `--ui-z-toast`, `--ui-z-agent` | the order of layers inside the page. A popover or a dialog needs none: the browser puts it on top |

## Movements

Use the class; do not write a second transition beside it.

| Class (`ui/motion.css`) | For |
|-------------------------|-----|
| `.ui-panel` | an anchored popover grows out of its trigger |
| `.ui-modal`, `.ui-sheet` | a `<dialog>` in the middle; one from an edge (`data-side`) |
| `<TransitionGroup name="ui-list">` | rows that come, go and change places after something the person did |
| `<Transition name="ui-swap">` in `.ui-swap` | one thing for another in the same box: icon and tick, label and spinner |
| `.ui-turn` with `data-turn` | the next or previous step, record or month |
| `.ui-arrive` | the parts of a dashboard, once, after a Skeleton |
| `.ui-changed` | a value the person just changed |

| Token | For |
|-------|-----|
| `--ui-duration-fast`, `--ui-duration`, `--ui-duration-slow` | feedback and leaving; arriving; what crosses much of the screen |
| `--ui-duration-move` | a pure change of place |
| `--ui-duration-spring`, `--ui-ease-spring` | together, for a part you can grab: a switch, a dropped card |
| `--ui-ease`, `--ui-ease-out` | from place to place; in and out of the page |
| `--ui-travel-sm`, `--ui-travel`, `--ui-travel-lg`, `--ui-scale-in` | how far something comes: a digit, a dialog, a step; the size a panel starts at |
| `--ui-stagger` | between the parts of `.ui-arrive` |
| `--ui-loading-delay` | how long a spinner or a Skeleton waits, so that a fast answer shows none |
| `--ui-motion`, `--ui-moves` | how much the whole look moves, 0 to 1; 0 or 1, whether anything travels |

Reduced motion is `--ui-motion: 0`: distances become 0 and fades stay. The person's system sets it, or the
application with `data-motion="reduced"` on `<html>` (`full` overrules the system). CSS of your own uses the travel
tokens, or multiplies its way with `--ui-motion`.

## What a look sets

A preset is one `:root` block that sets tokens and nothing else. It must set its own, or `scripts/contrast.ts` fails:
`--ui-raised`, `--ui-raised-line`, `--ui-danger`, `--ui-danger-fill`, `--ui-success`, `--ui-warning`, `--ui-info`,
`--ui-chart` and `--ui-chart-1` to `-6`. Usually it also sets the grounds, the inks, the lines, the accent with its
soft pair, the navigation, the letters, the radii, the shadows and `--ui-motion`. What it leaves out follows from these.

Colours are `light-dark(<light>, <dark>)`. Run `scripts/contrast.ts` after every change: it measures each pair the pieces
paint in both themes. Never set `--ui-touch-min` or the control heights below it.

`--ui-gray-*`, `--ui-blue-*`, `--ui-red-*`, `--ui-green-*` and `--ui-amber-*` make the defaults; nothing else reads them.

## Fonts

`ui/fonts/<look>.css` declares the letters of a look, the files lie in the directories it names, each with its licence
(all OFL). Only what a page shows is loaded. For a face of your own, write a file like it:

- `font-display: swap`, and a preload for the text face only.
- The Latin file last, when a family has two: both hold the space, the later rule wins, and the other loads only for a
  name that needs it.
- A local fallback with `size-adjust` and the ascent and descent overrides, one rule each for regular and bold: the
  text keeps its place when the file arrives.
- `ascent-override` on the face itself, if capitals do not stand in the middle of a Button.
- Test it with "1111 8888" (one width?), "Il1 O0" and "ąćęłńśźż čďěňřšťž". Accents beside their letters: the Latin file
  holds combining marks it has no places for, cut them out of it.

## Gotchas

- `--ui-danger` is for text and marks, `--ui-danger-fill` for a filled ground. The one is pale in dark themes.
- A soft ground wants its own `--ui-on-<state>-soft`, a chosen row `--ui-on-selected`.
- `--ui-motion` belongs on `<html>`: the other motion tokens are computed there and would not follow further down.
- `.ui-visually-hidden` (`base.css`) hides something for eyes only.
- `.ui-fade-y`, `.ui-fade-end`, `.ui-fade-x` (`base.css`): a box that scrolls fades where it goes on: at head and foot,
  at its foot only where something sticks to its head, or at both ends of a row. The ground and the border belong to
  the box around it.
- `data-density="compact"` on `<html>` tightens controls, rows, cards and gaps. Touch screens keep their targets.
- CSS ignores an unknown name; `ui-lint` reports it (UL-008).
