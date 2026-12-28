---
name: AppShell
tier: layout
group: Frame
line: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock
intent: [sidebar, navbar, app layout, bottom tabs, navigation rail, app shell, layout, navigation, top bar, main menu, dock, more tab, account menu, user menu]
uses: [Avatar, fit, Icon, Menu, NavList, Sheet, Tooltip]
livewire: false
status: ready
laws: [millers-law, serial-position-effect, jakobs-law]
---

# AppShell

The frame around every page: brand, areas, who is signed in, and the page between them. Its own width
decides the form: a column of areas, names under icons on tablets, tabs at the bottom on phones. The
entry of the current area carries one mark, and a record keeps the area it belongs to.

## When to use it

- Once per application, around the router view.
- Sign-in and other pages without areas take it with `bare`.

## Use something else when

- The content column of one page: [Page](../Page/Page.md).
- Views of one page: [Tabs](../Tabs/Tabs.md).
- Conversations, folders, the sections of the settings: [NavList](../NavList/NavList.md), in the
  `navList` slot or beside the content.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `AppShell.vue`, `AppShell.css` | to use it: skim; to change it: read | the parts, and where they stand |
| `ShellAreas.vue`, `ShellTabs.vue`, `ShellAccount.vue`, `size.ts` | to change it | the row of the top bar, the phone's tabs, the person, the width |
| the card of [NavList](../NavList/NavList.md) | to fill `nav` | what an entry can say, and which one is current |
| the card of `Menu` | to fill the account's menu | its items |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `AppShell.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | the application's name, unless the `brand` slot is given |
| `nav` | `readonly NavEntry[]` | `[]` | areas and groups that fold ([NavList](../NavList/NavList.md)). The first four areas are the phone's tabs: put the most used ones first. Up to five without anything else all are tabs |
| `account` | `Account` | - | `{ name, detail?, src?, menu }`: who is signed in. `menu` holds what belongs to the person: profile, theme, language, sign out |
| `bare` | `boolean` | `false` | no navigation, at no width |
| `layout` | `'bar' \| 'sidebar' \| 'top' \| 'tiles'` | `'bar'` | see below; once per application |
| `tabs` | `boolean` | `true` | `false` takes the phone's tabs away while a conversation or a form is open over them; that page needs a way back (`back` of PageHeader) |
| `dockCollapsed` | `boolean` | `false` | on tablets and phones the dock is a strip, so that a guide reaches the page |
| `remember` | `string` | - | the key under which this browser keeps which groups are folded |

| Layout | From 64rem | Tablet | Phone |
|--------|-----------|--------|-------|
| `bar` | a bar over a column of areas | names under icons | top bar and tabs |
| `sidebar` | one column: brand, areas, person | names under icons, a bar over them | top bar and tabs |
| `top` | brand, areas, person in one bar on the page's edges; what has no room is under More | the same | top bar and tabs |
| `tiles` | a bar over a column of large icons | the same | top bar and tabs |

## Events

None.

## Slots

| Slot | What |
|------|------|
| default | the page: a `Page` |
| `brand` | in place of the title: a logo with its name |
| `actions` | the end of the top bar (the head of the column in `sidebar`): search, inbox. Ghost Buttons; what belongs to the person goes into `account` |
| `navList` | the application's own list under the areas, a `NavList`. In `top` it is a column at the side, on phones it is in More |
| `navFooter` | one line at the foot: a switch of the workspace, a version. On phones it is in More |
| `banners` | above the page, on every page. One with the attribute `data-stays` sticks under the top bar |
| `dock` | a panel beside the page, over it on tablets and phones: `AgentDock`. Put `v-if` on the slot |

## Keys

| Keys | What |
|------|------|
| `Tab` | first the skip link, then brand, areas, person, page |
| `ArrowDown`, `ArrowUp`, `Home`, `End` | through the column of areas |
| `Escape` | closes More, a group beside the rail, the account's menu |

A screen that gets narrower or wider keeps the keyboard on the same entry.

## Motion

The mark travels to the new entry in `--ui-duration`; nothing moves on the first paint. The page makes
room for the dock at once and the dock slides in over that room. The phone's tabs slide out and in with
`tabs`. With reduced motion things fade.

## Texts

`ui.skipToContent`, `ui.mainNav`, `ui.more`, `ui.account`.

## Agent

Areas are links with their labels; `aria-current` is `page` on this page and `true` on the area a record
belongs to. The page is `main#ui-main`.

## Look

`bar` and `tiles` draw the top bar on `--ui-chrome`, the others on `--ui-nav`; the column and the tabs are
always `--ui-nav`, so a phone has the grounds of the desktop. The current entry is
`--ui-nav-current`, `--ui-on-nav-current`, `--ui-nav-radius`, `--ui-nav-inset` and `--ui-nav-shadow`: a
pill on the page's ground, or a slab from edge to edge. Counts read `--ui-nav-count`. Sizes are
`--ui-topbar-h`, `--ui-sidebar-w`, `--ui-sidebar-rail-w`, `--ui-tiles-w`, `--ui-dock-w`, `--ui-tabbar-h`.

## Gotchas

- It sets `--ui-sticky-top` and `--ui-sticky-bottom` for whatever sticks inside the page. A scroll box of
  its own inside the page sets both to `0px`.
- `100dvh` high. In a preview or beside something else set `--ui-shell-h` around it; the box that scrolls
  is then its own, and `contain: layout` on a box around that keeps the dock and the tabs inside.
- An `actions` slot with words in it leaves the title little room on phones: icon-only Buttons there.
- An area that shows when it should not: give the route a path under the area, or the entry a `match`.
