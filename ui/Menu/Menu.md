---
name: Menu
tier: primitive
group: Actions
line: List of actions behind one button, for table rows, cards and the top bar
intent: [dropdown, kebab menu, context menu, row actions, user menu, menu, dropdown menu, more actions, overflow menu, action menu]
uses: [Popover, Button, Icon]
livewire: false
status: ready
laws: [flow, hicks-law, law-of-similarity, serial-position-effect]
---

# Menu

A dropdown list of actions on `Popover` (role `menu`): a click outside or Escape closes it and
focus returns to the trigger. The default trigger is a ghost "more" button; bring your own
through the `trigger` slot. Items are buttons, or router links when they have `to`.

## When to use it

- Several actions on one thing without room for a Button each. Entries can also be links.
- A destructive entry stands last and opens a Dialog instead of acting.

## Use something else when

- One or two actions with room for them: [Button](../Button/Button.md).
- Choosing a value: [Select](../Select/Select.md), or [Combobox](../Combobox/Combobox.md) for a long
  list.
- Fields, filters or text in the panel: [Popover](../Popover/Popover.md).
- Any action of the application by its name:
  [CommandPalette](../blocks/CommandPalette/CommandPalette.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Menu.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Popover`, `Button`, `Icon` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Menu.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `MenuItem[]` | required | see below; an item with `label: '-'` is a separator |
| `align` | `start \| end` | `end` | which edge of the menu lines up with the trigger; `end` for row menus at the right |
| `label` | `string` | `ui.actions` | accessible name of the default trigger and of the menu |

`MenuItem` (exported from `Menu.vue`): `label` (string), `icon` (an `IconName`), `danger`
(red text, destructive), `disabled`, `action` (the livewire call name, rendered as
`data-action`), `to` (a `RouteLocationRaw`, renders a `RouterLink`), `run` (called on activation).

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `trigger` | `{ open, toggle, expanded }` | your own button: `<Button v-bind="expanded" @click="toggle">`; `expanded` carries `aria-expanded`, `aria-haspopup` and `aria-controls` |

## Events

None: each item runs its own `run` or follows its `to`. The menu closes after any activation.

## Exposes

`toggle()`, to open the menu from somewhere else (a keyboard shortcut, a demo).

## Agent

Every item that mutates data has `action`; it becomes `data-action` on the `menuitem` (D23), so
the driver can call it without opening the menu by hand. The menu is `role="menu"`, its items
`role="menuitem"`, separators `role="separator"`.

## Gotchas

- A destructive item does not act directly: its `run` opens a `Dialog` with `variant="danger"`.
  The menu closes and focus returns to the trigger first, so the dialog gives focus back there.
- Arrow keys, Home and End move between enabled items; disabled items are skipped. A letter
  moves to the next enabled item whose text starts with it, wrapping (one key, no typed word;
  APG Menu pattern). Tab closes the menu and moves on from the trigger.
- Order items by intent, groups split by `-` separators; a `danger` item goes last, behind a
  separator.
- Placement, following and light dismiss are `Popover`'s; see its card.
