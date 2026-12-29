---
name: AppShell
tier: layout
group: Frame
line: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock
intent: [sidebar, collapsible sidebar, navbar, app layout, bottom tabs, navigation rail, app shell, layout, navigation, top bar, main menu, dock, more tab, account menu, user menu]
uses: [Avatar, beyond, fit, focus, Icon, Menu, NavList, Sheet, shortcuts, tempo, Tooltip]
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
| `ShellAreas.vue`, `ShellTabs.vue`, `ShellAccount.vue`, `size.ts` | to change it | the row of the top bar, the phone's tabs, the person; the width, the folded column, the page's place |
| the card of [NavList](../NavList/NavList.md) | to fill `nav` | what an entry can say, and which one is current |
| the card of `Menu` | to fill the account's menu | its items |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `AppShell.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Example

In a project made with `node copy.mjs start <look>` this is `src/App.vue`, with one area, `{ label: 'Home', icon: 'house', to: { name: 'home' } }`: add to that. An area comes after
its route: a name that `src/router.ts` has not throws. The four names here, `waiting` and `signOut` are those of another application.

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { RouterView } from 'vue-router'
import AppShell, { type Account, type NavEntry } from '@/ui/AppShell/AppShell.vue'
import Toast from '@/ui/Toast/Toast.vue'

const props = defineProps<{ waiting: number; signOut: () => void }>()
// Names of routes in src/router.ts. Computed, or a count would stay as it was at first.
const nav = computed<NavEntry[]>(() => [
  { label: 'Orders', icon: 'list', to: { name: 'orders.list' }, count: props.waiting },
  { label: 'Customers', icon: 'users', to: { name: 'customers.list' } },
  { label: 'Warehouse', icon: 'warehouse', items: [{ label: 'Items', icon: 'package', to: { name: 'items.list' } }, { label: 'Counts', icon: 'clipboard-list', to: { name: 'counts.list' } }] },
])
const account: Account = { name: 'Jana Behrens', detail: 'Sales', menu: [{ label: 'Sign out', icon: 'log-out', action: 'logout', run: props.signOut }] }
</script>

<template>
  <AppShell title="Harlow Supplies" layout="sidebar" :nav="nav" :account="account">
    <RouterView />
  </AppShell>
  <Toast />
</template>
```

`node copy.mjs start <look>` writes a frame like this one as `src/App.vue`, with the areas and the account of a new project: change those there. The routes
are yours, and `waiting` and `signOut` come from what holds them.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | the application's name, unless the `brand` slot is given; what has no room ends in dots, and where a phone has room for two letters only it is left out |
| `nav` | `readonly NavEntry[]` | `[]` | areas and groups that fold ([NavList](../NavList/NavList.md)). The first areas are the phone's tabs: put the most used ones first. Five have room; with a sixth, a group, a `navList` or a `navFooter` the last place is More, which holds the rest, and what is in a group is never a tab. One alone has none, its records need a way back. Enlarged letters leave room for fewer, down to two and More |
| `account` | `Account` | - | `{ name, detail?, src?, menu }`: who is signed in. `menu` holds what belongs to the person: profile, theme, language, sign out |
| `bare` | `boolean` | `false` | no navigation, at no width |
| `layout` | `'bar' \| 'sidebar' \| 'top' \| 'tiles'` | `'bar'` | see below; once per application |
| `wide` | `boolean` | `false` | in `top`: the bar reaches both edges on every page. Set it where some pages are `full` or `fill` and others are not: without it the areas stand elsewhere from page to page |
| `tabs` | `boolean` | `true` | `false` takes the phone's tabs away while a conversation or a form is open over them; that page needs a way back (`back` of PageHeader) |
| `listUnread` | `boolean` | `false` | something is new in the `navList`: on a phone, where that list is in More, More says so |
| `dockCollapsed` | `boolean` | `false` | on tablets and phones the dock is a strip, so that a guide reaches the page |
| `remember` | `string` | `'ui.nav'` for the column | the key under which this browser keeps which groups are folded, and with `.column` whether the column is. Give one where two applications share an address |

| Layout | From 64rem | Tablet | Phone |
|--------|-----------|--------|-------|
| `bar` | a bar over a column of areas | names under icons | top bar and tabs |
| `sidebar` | one column: brand, areas, person | names under icons, a bar over them | top bar and tabs |
| `top` | brand, areas, person in one bar on the page's edges; what has no room is under More | the same | top bar and tabs |
| `tiles` | a bar over a column of large icons | the same | top bar and tabs |

In `bar` and `sidebar` a look can leave the icons out of the open column (`--ui-sidebar-icon: none`, as `neutral` does); folded, on a
tablet and on a phone they are there. In both the person can fold the column at its edge: names under icons as on a tablet, and
the room goes to the page. The `navList` is hidden while it is folded, with its groups and its place as they were; the dock
keeps its place.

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
| `banners` | above the page, on every page. One with the attribute `data-stays` sticks under the top bar. One with `data-foot`, the [ConnectionBanner](../blocks/ConnectionBanner/ConnectionBanner.md), is the last line of the page |
| `dock` | a panel beside the page, over it on phones: `AgentDock`. On a tablet it takes at most 45 percent, and the `navList` gives its column meanwhile, so the page keeps the width of a phone. Put `v-if` on the slot |

## Keys

| Keys | What |
|------|------|
| `Tab` | first the skip link, then brand, areas, person, page; on a phone brand and person, the page, then the tabs under it |
| `ArrowDown`, `ArrowUp`, `Home`, `End` | through the column of areas |
| `Escape` | closes More, a group beside the rail, the account's menu |
| `Ctrl B`, `Cmd B` | folds the column and unfolds it, where there is one with names |

A tap on the tab of the page one is on goes back to its top, or to that of the pane on the screen, and opens the area as its tab does:
what was opened beside a list is closed.

On a phone an open dock covers the page and the tabs, and the keyboard and a screen reader pass over both. A banner that stays
(`data-stays`) stands above the dock and what the `ConnectionBanner` says below it, and both can be read and pressed; another banner is hidden meanwhile. A dock that
closes gives the focus back to what opened it.

A screen that gets narrower or wider keeps the keyboard on the same entry. The focus in a bar, the column or
the tabs leaves the page where it was scrolled to.

## Motion

The mark travels to the new entry in `--ui-duration`; nothing moves on the first paint. The page makes
room for the dock at once and the dock slides in over that room. When the column folds the page slides to
its new edge with all that is on it. The phone's tabs slide out and in with
`tabs`. With reduced motion things fade.

## Texts

`ui.skipToContent`, `ui.mainNav`, `ui.navFold`, `ui.navUnfold`, `ui.shortcutsEverywhere`, `ui.more`, `ui.account`.

## Agent

Areas are links with their labels; `aria-current` is `page` on this page and `true` on the area a record
belongs to. The page is `main#ui-main`; the skip link puts the focus there and leaves the address alone.

## Look

`bar` and `tiles` draw the top bar on `--ui-chrome`, the others on `--ui-nav`; the column and the tabs are
always `--ui-nav`, so a phone has the grounds of the desktop. The current entry is
`--ui-nav-current`, `--ui-on-nav-current`, `--ui-nav-radius`, `--ui-nav-inset` and `--ui-nav-shadow`
(in the tabs `--ui-tabbar-shadow`): a pill on the page's ground, a slab from edge to edge, or a line. With
`--ui-nav-drop` its mark goes on to the page, and with `--ui-bg` as its ground and no line (`--ui-nav-edge`)
the current area opens to it. Counts read `--ui-nav-count`,
the bell in a bar of that ground `--ui-nav-signal`. With `--ui-nav-corner` the page is a sheet with round
corners wherever it meets the frame: under a bar, beside a column, over the tabs of a phone. Sizes are
`--ui-topbar-h`, `--ui-sidebar-w`, `--ui-sidebar-rail-w`, `--ui-tiles-w`, `--ui-dock-w`, `--ui-tabbar-h`.

A look may wish the head of a page in the margin beside it (`--ui-header-place`). The shell grants it with the
layout `top` from 78rem on, while there is neither a `navList` nor a `dock` (`data-margin`).

## Gotchas

- It sets `--ui-sticky-top` and `--ui-sticky-bottom` for whatever sticks inside the page. A scroll box of
  its own inside the page sets both to `0px`. The lower one is the tabs of a phone (`--ui-shell-tabs`) and the line that says the connection
  is lost (`--ui-shell-foot`), so it changes while the page is open: never write the height of the tabs instead.
- At least `100dvh` high, and the window scrolls. In a preview or beside something else a box around it does: `--ui-shell-h: 32rem; height: 32rem; overflow: auto`, and
  `contain: layout` on a box around that keeps the dock and the tabs inside.
- What sticks to an edge of the screen and holds something to press carries `data-sticks`, as the bars here,
  PageHeader's page bar and [ActionBar](../ActionBar/ActionBar.md) do. Without it a browser scrolls the page to
  where the thing would stand if it did not stick, each time the focus goes in.
- An `actions` slot with words in it leaves the title little room on phones: icon-only Buttons there.
- An `unread` area, a sign and a number are also said by the phone's tabs, by More and by a group for what stands behind them.
- A page that is no area counts as one of the `navList`: on a phone More is current for it.
- The current area is the one whose path is that of the page or the longest above it. A page that marks none: put its path under the area's, or name it in the entry's
  `match` (a path or several). `match` only adds; a wrong one marked means that another path is longer.
- On paper only the page is left: sidebar, bars, tabs and dock are not printed, and the head of a page stands over it in every look.
