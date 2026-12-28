---
name: tokens
tier: primitive
group: Modules
line: What each design token is for, what a look must set, and the shared movements
intent: [colour, theme, spacing, font, radius, shadow, animation, css variables, custom properties, brand colours, typography]
uses: []
livewire: false
status: ready
laws: [law-of-similarity, aesthetic-usability-effect]
---

# tokens

Every colour, length, letter and time is a custom property `--ui-*`. `ui/tokens.css` gives each a value, a preset
gives some another, a piece only reads them. Pick by purpose, never by the colour that
happens to match: the next look changes it.

Import order: `tokens.css`, `base.css`, `motion.css`, `fonts/<look>.css`, `presets/<look>.css`.

## When to use it

- You write CSS and need a colour, a distance, a size or a time.
- You make a look for a product: see "What a look sets".
- Something has to move: see "Movements".

## Use something else when

- Which look: [Choosing a look](../patterns/choosing-a-look.md).
- Should it move at all: [Showing a change](../patterns/showing-a-change.md).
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
| `--ui-surface-2` | a hovered row or item, a quiet block in it, a field not available |
| `--ui-surface-3` | the same, pressed |
| `--ui-sunk` | lower than the page: a well, a code block |
| `--ui-raised`, `--ui-raised-line` | what floats over the page (Popover, Menu, Dialog, Sheet, Toast) and its line. Lighter than the surface in dark themes |
| `--ui-selected`, `--ui-on-selected` | a chosen row, option or item. Never the hover ground |
| `--ui-chrome`, `--ui-on-chrome`, `--ui-chrome-scheme` | the frame: top bar, brand panel. `dark`: also by day; `inherit` where it is pale |
| `--ui-bare`, `--ui-on-bare` | the top bar of a page without navigation: the sign-in |
| `--ui-brand-pattern`, `--ui-brand-mark` | the look's drawing on a `BrandPanel` (a `mask`) and its colour, 3:1 on the chrome |
| `--ui-brand-edge`, `--ui-brand-parts` | over how much of its start the drawing comes out of the ground beside words, `0px` for solid marks; drawing and words on `one` ground, or as tiles `apart` |
| `--ui-scrim` | behind a Dialog or Sheet |
| `--ui-track` | the empty part of a bar, a ring, a meter, a slider |
| `--ui-skeleton` | a placeholder, mixed from `currentColor`: it shows on every ground |
| `--ui-paper`, `--ui-on-paper`, `--ui-paper-line`, `--ui-paper-mark` | a printed page on the screen, light in both themes; the mark: a highlighted passage |
| `--ui-text-selection` | text somebody selects |

## Ink and lines

| Token | For |
|-------|-----|
| `--ui-ink` | headings, values, what is read first |
| `--ui-ink-2` | running text beside a heading, labels |
| `--ui-muted` | what may be skipped: dates, hints, units. 4.5:1 |
| `--ui-placeholder` | an example inside an empty field |
| `--ui-disabled-ink`, `--ui-disabled-opacity` | what cannot be used now; opacity for a whole control |
| `--ui-border` | around a card or a table |
| `--ui-border-strong` | around a field or a Button: 3:1 to the ground |
| `--ui-field-ground` | in a field that can be filled in |
| `--ui-field-line-hover` | around a field under the pointer |
| `--ui-field-autofill` | a field the browser filled in, in place of its blue |
| `--ui-field-ink` | what somebody wrote or chose in a field; what can only be read there keeps `--ui-ink` |
| `--ui-field-focus` | the ground of the field one types in |
| `--ui-divider` | between two rows or two parts of one surface |

## Accent and the primary action

| Token | For |
|-------|-----|
| `--ui-accent`, `--ui-accent-hover`, `--ui-accent-active` | what is on: a tick, a switch, the tab line. Never the ground of a region |
| `--ui-link`, `--ui-link-hover` | words one can press: a link, the quiet Button at the end of a row. The accent, unless a look tells what is chosen from what is pressed |
| `--ui-on-accent` | text and ticks on the accent |
| `--ui-accent-soft`, `--ui-on-accent-soft` | a tint for what belongs to a choice: a Badge, a drop target |
| `--ui-focus` | the focus ring |
| `--ui-primary`, `--ui-primary-hover`, `--ui-primary-active`, `--ui-on-primary` | the one primary Button of a page: the accent, or a colour of its own |
| `--ui-button-ground`, `--ui-button-line`, `--ui-button-hover`, `--ui-button-press` | every other Button, at rest and touched; without a line the grounds are mixed from the ink |

## States

Each state has the same parts. A state is never colour alone: a word or an icon stands beside it.

| Part | For |
|------|-----|
| `--ui-danger`, `--ui-success`, `--ui-warning`, `--ui-info` | a mark: a dot, an icon, a bar (3:1). `--ui-danger` is for text too |
| `--ui-success-ink`, `--ui-warning-ink`, `--ui-info-ink` | the state as text |
| `--ui-danger-soft`, `--ui-success-soft`, `--ui-warning-soft`, `--ui-info-soft` | a tinted ground |
| `--ui-on-danger-soft`, `--ui-on-success-soft`, `--ui-on-warning-soft`, `--ui-on-info-soft` | text on that ground |
| `--ui-danger-fill`, `--ui-danger-fill-hover`, `--ui-danger-fill-active`, `--ui-on-danger-fill` | the filled Delete button and a count that needs somebody |
| `--ui-banner-ground` | under the tint of a Banner; without one it is mixed into the page |

`info` is work in progress. It is apart from the accent, so that "running" never looks like "chosen". The inks and
softs are mixed from the mark; a look sets the mark and is done.

## Charts

| Token | For |
|-------|-----|
| `--ui-chart` | the only series |
| `--ui-chart-mark` | the one that counts while the others step back: today among the days |
| `--ui-chart-quiet` | what steps back for it, a comparison |
| `--ui-chart-1`, `--ui-chart-2`, `--ui-chart-3`, `--ui-chart-4`, `--ui-chart-5`, `--ui-chart-6` | several series, in this order and tied to the thing they show. The seventh is "Other" |
| `--ui-chart-grid` | lines behind the marks |

A good or bad value takes a state, not a chart colour.

## Letters

| Token | For |
|-------|-----|
| `--ui-font-sans` | everything, unless another is named |
| `--ui-font-display`, `--ui-weight-display`, `--ui-tracking-display` | headings, and what stands as large (`.ui-display`) |
| `--ui-font-headline` | the figure of a tile, a chart, a ring |
| `--ui-font-figures` | figures in a table (right-aligned, or a column with `figures`) and a BarList |
| `--ui-font-mono` | code, keys, identifiers |
| `--ui-font-control`, `--ui-weight-control`, `--ui-text-control`, `--ui-text-control-sm` | a Button, a tab, a segment, an area of the navigation |
| `--ui-text-xs` (12 px) | dates, counts, a hint under a field |
| `--ui-text-sm` (14 px) | table cells, notes, messages, small controls |
| `--ui-text-md` (16 px) | the page; 15 px in compact density |
| `--ui-text-lg` (18 px) | the title of a card, a dialog, a sheet |
| `--ui-text-xl` (22 px) | the name of a record beside its list, the sign-in title, in most looks the title of a page on a phone |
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
| `--ui-space-1`, `--ui-space-2`, `--ui-space-3`, `--ui-space-4`, `--ui-space-5`, `--ui-space-6`, `--ui-space-8`, `--ui-space-10`, `--ui-space-12`, `--ui-space-16` | times 4 px. Up to 2 inside a control, 3 and 4 inside a group, 6 and more between groups |
| `--ui-page-p`, `--ui-page-max`, `--ui-content-max` | the page's margin, its widest, the widest of a form or a text page |
| `--ui-page-blocks` | the cards and tables of a page: `apart`, or `touch` as panes with one line between two |
| `--ui-radius-sm`, `--ui-radius-control`, `--ui-radius-button`, `--ui-radius-card`, `--ui-radius-badge`, `--ui-radius-pill` | by what has the corner. Inside another corner: the outer radius less the distance, `max(0px, calc(...))` |
| `--ui-avatar-ground`, `--ui-avatar-tint` | the disc of a person without a picture, and the share of a colour from the name in it. 0% in a look without a tint |
| `--ui-badge-tint`, `--ui-badge-line`, `--ui-badge-warning`, `--ui-on-badge-warning` | the share of its state's colour in the ground of a Badge, and in the line of a stamp; ground and ink of the tone `warning`, which a look may fill |
| `--ui-border-width` | every line around something |
| `--ui-shadow-sm` | what lies on the page: a card, the thumb of a switch |
| `--ui-shadow-md` | what hangs on a control: a menu, a list, a toast |
| `--ui-shadow-lg` | what stands over the page: a dialog, a sheet |
| `--ui-icon-sm`, `--ui-icon-md`, `--ui-icon-lg`, `--ui-icon-stroke` | 16 beside small text, 20 in controls, 24 alone; one stroke for all |
| `--ui-control-h`, `--ui-control-h-sm`, `--ui-control-h-lg`, `--ui-menu-h`, `--ui-control-px` | the height of Buttons, fields and the entries of a Menu; their inner margin. 44 px and more on a touch screen |
| `--ui-touch-min`, `--ui-touch-floor` | the smallest target for a finger; that size on a touch screen, 0 with a mouse |
| `--ui-field-text-min` | text in a field: 16 px, or iOS zooms in |

## Parts a look may draw its own way

| Token | For |
|-------|-----|
| `--ui-card-ground`, `--ui-card-line`, `--ui-card-line-w`, `--ui-card-shadow`, `--ui-card-p` | a card: ground, line and its width, shadow, what its text keeps from the edge |
| `--ui-card-box`, `--ui-card-rule`, `--ui-card-lead`, `--ui-card-link` | 1 is a box, 0 a section of the page under a rule in this colour, with this much room under it; one that can be pressed stays a `box` or is a `section` too |
| `--ui-card-link-line`, `--ui-choice-line` | the line of a card one can press or lift; of an option card or a reaction |
| `--ui-field-box` | 1 is a box; 0 leaves the line under a field, which then shows its state |
| `--ui-card-title`, `--ui-card-title-w` | its title `above` the body, or `beside` it in a margin this wide if the body keeps 22rem |
| `--ui-grid-gap`, `--ui-grid-line` | cards side by side. A gap of 1px and a line colour make panes that touch |
| `--ui-table-ground`, `--ui-table-stripe`, `--ui-table-frame`, `--ui-table-edge`, `--ui-table-radius`, `--ui-table-rule` | the table: ground, every second row, the box around it, or a strong line above and below it, corner, the line between rows |
| `--ui-table-head`, `--ui-table-head-card`, `--ui-table-head-scheme`, `--ui-on-table-head`, `--ui-on-table-head-active`, `--ui-table-head-case`, `--ui-table-head-tracking`, `--ui-font-table-head`, `--ui-table-head-weight`, `--ui-table-head-text` | its head, and on a surface (`dark`: also by day), the head of the sorted column, their letters |
| `--ui-table-inset`, `--ui-table-bleed`, `--ui-table-out`, `--ui-table-rule-out` | the outer columns to its edge; how far a row's ground reaches past its text in a Card and on the page, and whether the lines go there too (1) or end with the text (0) |
| `--ui-table-group`, `--ui-table-total`, `--ui-table-total-ink`, `--ui-table-total-end` | a group's head, the line over the sums and its colour, the line under them |
| `--ui-table-text`, `--ui-table-text-narrow`, `--ui-table-row-min`, `--ui-row-py` | text size of a row, also in a table under 52rem, and its height; its Button is no higher |
| `--ui-table-figure-rule`, `--ui-table-figure-size` | the line in front of a column of figures (`3px double`), their size to the text (a serif's are small) |
| `--ui-strip`, `--ui-strip-line`, `--ui-strip-scheme` | a strip at the foot of the screen: ground, line over it, `dark` when it is dark by day too |
| `--ui-sign-in-columns` | how the brand and the sign-in beside it share the width |
| `--ui-header-ground`, `--ui-header-pad`, `--ui-header-lift`, `--ui-header-bleed`, `--ui-header-rule` | the page header: a band of colour, or a line under it |
| `--ui-header-place`, `--ui-header-w` | `above` the page, or `beside` it in a margin this wide |
| `--ui-title-narrow` | the title of a page on a phone; from there on it has `--ui-text-2xl` |
| `--ui-subtitle-text`, `--ui-subtitle-weight`, `--ui-subtitle-leading` | the line under a page's title; as large as that, the two read as one sentence |
| `--ui-tab-line`, `--ui-tab-rule`, `--ui-tab-p` | the line under the current tab and the one under all, the room beside its words |
| `--ui-item-inset`, `--ui-item-radius`, `--ui-item-rule` | rows of ItemList and Tree: edge to edge with a rule between them, or plates with corners |
| `--ui-tab-ground`, `--ui-on-tab`, `--ui-on-tab-count`, `--ui-tab-radius`, `--ui-tab-shadow`, `--ui-tab-inset`, `--ui-tab-reach`, `--ui-tab-hang` | or a plate: ground, words, number, shape, its distance to the strip, how far it goes past the words. Hang 0: the first plate, not its word, stands on the edge |
| `--ui-sheet-inset` | how far a Sheet, a dock and the panel of a sign-in stand from the edges of the screen; then they have corners |
| `--ui-nav`, `--ui-on-nav`, `--ui-nav-muted`, `--ui-nav-line`, `--ui-nav-focus` | sidebar and phone bar |
| `--ui-nav-hover`, `--ui-on-nav-hover`, `--ui-nav-current`, `--ui-on-nav-current` | an entry under the pointer, the page you are on |
| `--ui-nav-radius`, `--ui-nav-inset`, `--ui-nav-shadow`, `--ui-tabbar-shadow`, `--ui-nav-weight` | an entry's shape, its distance to the edge, what the current one adds, also in a phone's tabs |
| `--ui-sidebar-current`, `--ui-on-sidebar-current`, `--ui-sidebar-shadow` | the ground, the letters and the mark of the current one in a column at the side, for a look whose mark is the rule under a top bar |
| `--ui-nav-drop`, `--ui-nav-edge` | how far the mark of the current area goes on toward the page, and the line between the two. `0px` and the ground `--ui-bg` open it to the page |
| `--ui-nav-count`, `--ui-on-nav-count`, `--ui-nav-signal`, `--ui-on-nav-signal` | the number at an entry, at the bell (3:1) |
| `--ui-chrome-edge` | the line under a top bar on the chrome |
| `--ui-nav-corner` | corners of the page where it meets a top bar, a column or a phone's tabs: a sheet on the ground of the nav |

## Set by the shell, read by the pieces

| Token | For |
|-------|-----|
| `--ui-sticky-top`, `--ui-sticky-bottom` | where something sticky stops, under the top bar and above the phone bar |
| `--ui-toast-lift` | what else toasts clear at the bottom: a composer sets it on `<html>`. ActionBar and dock they clear by themselves |
| `--ui-topbar-h`, `--ui-tabbar-h`, `--ui-sidebar-w`, `--ui-sidebar-rail-w`, `--ui-tiles-w`, `--ui-dock-w` | the measures of its bars |
| `--ui-pagebar-h` | the bar with a page's title once that has scrolled away |
| `--ui-tooltip-w` | the widest tooltip |
| `--ui-z-sticky`, `--ui-z-drawer`, `--ui-z-overlay`, `--ui-z-toast`, `--ui-z-agent` | the order of layers inside the page. A popover or a dialog needs none |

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
| `--ui-loading-delay` | how long a spinner or a Skeleton waits |
| `--ui-motion`, `--ui-moves` | how much the whole look moves, 0 to 1; 0 or 1, whether anything travels |

Reduced motion is `--ui-motion: 0`: distances become 0 and fades stay. The person's system sets it, or the
application with `data-motion="reduced"` on `<html>` (`full` overrules the system). CSS of your own uses the travel
tokens, or multiplies its way with `--ui-motion`.

## What a look sets

A preset is one `:root` block that sets tokens and nothing else. It must set its own, or `scripts/contrast.ts` fails:
`--ui-raised`, `--ui-raised-line`, `--ui-danger`, `--ui-danger-fill`, `--ui-success`, `--ui-warning`, `--ui-info`,
`--ui-chart` and `--ui-chart-1` to `-6`. Usually also grounds, inks, lines, accent, navigation,
letters, radii, shadows and `--ui-motion`. What it leaves out follows from these.

The letters of a look, and how to bring a face of your own: [Choosing a look](../patterns/choosing-a-look.md).
Colours are `light-dark(<light>, <dark>)`. Run `scripts/contrast.ts` after every change. A control height is
`max(2rem, var(--ui-touch-floor))`, so that a finger keeps its 44 px.

`--ui-gray-*` and the other rows of one colour make the defaults; nothing else reads them.

## Gotchas

- `--ui-danger` is for text and marks, `--ui-danger-fill` for a filled ground. The one is pale in dark themes.
- A soft ground wants its own `--ui-on-<state>-soft`, a chosen row `--ui-on-selected`.
- `--ui-motion` belongs on `<html>`: the other motion tokens are computed there.
- `.ui-fade-y`, `.ui-fade-end`, `.ui-fade-x` (`base.css`): a box that scrolls fades where it goes on: at head and foot,
  at its foot (something sticks to its head), at both ends of a row. Ground and border belong to the box around it.
- `.ui-visually-hidden` hides for eyes only.
- `data-density="compact"` on `<html>` tightens controls, rows, cards and gaps. Touch screens keep their targets.
- CSS ignores an unknown name; `ui-lint` reports it (UL-008).
