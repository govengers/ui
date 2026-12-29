---
name: NavList
tier: layout
group: Frame
line: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels
intent: [navigation, side navigation, nav list, chat history, conversations, folders, projects, settings sections, collapsible groups, unread, sidebar items]
uses: [fit, Icon, Popover, Tooltip]
livewire: false
status: ready
laws: [millers-law, law-of-proximity]
---

# NavList

A list of links that says where one is. Groups fold and keep what matters in sight: the entry of this
page, what is unread, and how much waits in the folded ones. [AppShell](../AppShell/AppShell.md) draws
its areas with it; an application takes it for its own list beside them.

## When to use it

- The application's own list in AppShell's `navList` slot: conversations, folders, projects, channels.
- The sections of a long page or of the settings, beside their content.

## Use something else when

- The main areas: the `nav` of [AppShell](../AppShell/AppShell.md), which also makes the phone's tabs of them.
- Two to six views of one page: [Tabs](../Tabs/Tabs.md).
- Records to search, sort or select: [Table](../Table/Table.md).
- Commands instead of places: [Menu](../Menu/Menu.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `NavList.vue`, `nav.ts` | to use it: skim; to change it: read | the behaviour; `nav.ts` holds the types and which entry is current |
| `NavEntry.vue`, `NavName.vue`, `NavFlyout.vue`, `travel.ts` | to change it | one entry, the name of a group, a group on the rail, the mark's way |
| the cards of `Icon`, `Popover`, `Tooltip` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `NavList.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `entries` | `readonly NavEntry[]` | required | entries (`{ label, to, icon?, count?, countLabel?, mark?, unread?, match?, id? }`) and groups (`{ label, items, icon?, folded?, id? }`), in the order they stand |
| `label` | `string` | - | its name; the list is a navigation landmark then. Leave it out inside a `nav` that has one |
| `size` | `'md' \| 'sm'` | `'md'` | `sm` for long lists; 44 px on touch either way |
| `shape` | `'list' \| 'rail' \| 'tiles'` | `'list'` | the last two put the name under the icon, as AppShell does on tablets and in `tiles` |
| `remember` | `string` | - | the key under which this browser keeps which groups are folded |
| `current` | `NavItem \| null` | from the address | for a list that is not the address, such as a chosen view. The entry with its `id`, else its label, is the current one, so entries may be made anew |
| `rowAttrs` | `(item) => attributes` | - | on the link of an entry: what [`useDrag`](../drag.md) binds, `item(id, { keys: true })`, for an order people make themselves |

A folded group keeps in sight the page one is on, what is `unread` and what has a `mark` with a `tone`; its heading
says what the counts of the others come to, "+4", and in a tooltip what that means.

Current is the entry whose path the address has, or the longest one above it: at `/customers/42` it is
`/customers`. `/` counts only for itself. An entry with a query needs the same values in the address (`?view=` is not the same as no `view`), one with
a hash (`/settings#people`, a section of a page) the same hash.
`match` names paths that belong to an entry without lying under it. `mark` is a sign with a name:
`{ icon: 'circle-exclamation-point', label: 'Failed', tone: 'danger' }`.

## Events

None. An entry is a link.

## Slots

| Slot | What |
|------|------|
| `lead` | in place of the icon, with `{ item }`: an Avatar |
| `trail` | in place of the count and the sign, with `{ item }` |
| `groupEnd` | at the end of a group's heading, with `{ group }`: a small Button that adds to it. On the rail and in tiles it stands in the group's panel, or under its entries |

## Keys

| Keys | What |
|------|------|
| `Tab` | through headings and entries |
| `ArrowDown`, `ArrowUp` | the next one, over headings and entries alike, in the panel of a group too |
| `Home`, `End` | the first, the last |
| `Enter` | opens the entry; on a heading folds or unfolds the group |

An entry that folds away or goes while the focus is on it hands it to the next one.

## Motion

The mark travels to the new entry in `--ui-duration`, and turns round where it is when another one is
chosen on the way. It does not move on the first paint. Between two groups that are far apart, or when
it was not on the screen, it appears instead. A group folds in `--ui-duration-move`; what stands under it
slides along. An entry that joins the list, leaves it or gets another place moves the others aside. With
reduced motion nothing travels.

## Texts

`ui.unread`, read with the name of an entry in strong ink, and `ui.navWaiting` for what waits in a folded group; all other
words come from the entries.

## Agent

Entries are links with their labels; `aria-current` is `page` on this page and `true` on the area a
record belongs to. A group's heading is a button with `aria-expanded`.

A name that is cut, the `countLabel` of a number and the `label` of a sign stand in a tooltip, under the pointer and with the focus.

## Look

It lies on the page and reads its tokens; in a card or a panel set `--ui-selected-page: var(--ui-selected)`
around it. A ground of its own (AppShell's column) sets `--ui-nav-list-ink`, `-strong`,
`-muted`, `-hover`, `-on-hover`, `-current`, `-on-current`, `-count`, `-on-count`, `-line`, `-shadow` and
`-focus` around it, and `-ground`, the colour of the ground itself, for the ring round a number on the rail.
Radius, inset and gap are `--ui-nav-radius`, `--ui-nav-inset` and `--ui-nav-list-gap`; `--ui-nav-list-mark-w`
and `-mark-h` are the size of the mark where it is not that of the entry, `-mark-x` and `-mark-y` where it begins, and
`-mark-top` and `-mark-end` the corners of a side that opens to the page.

## Gotchas

- Without `unread` on any entry all of them stand in full ink. As soon as one entry carries it, `true` or
  `false`, the others step back: give it to every entry of a list that has it.
- Two entries of one list with the same label need an `id`; so does a group with `remember` whose label is
  translated, or it opens again with the other language.
- `count` is what waits for the person, not how many there are. A number alone does not say of what: give it a `countLabel`,
  "16 waiting for payment", which is read out in its place.
- On the rail a group whose entries have no icons is one entry that opens beside it: give the group an `icon`. It says for
  them what waits, whether something is new, and the most pressing sign; the slots and `rowAttrs` reach its panel.
- Under a finger, where no tooltip comes, a long name in a list has two lines, and the words of a sign stand under it.
- A list scrolls to its current entry, once. In a preview whose page scrolls in a box the page stays: a box with a `main`
  in it is no list.
- Under an icon a sign and a number hang at its two corners. A sign without a `tone` is easily missed there.
