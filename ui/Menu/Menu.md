---
name: Menu
tier: primitive
group: Actions
line: List of actions behind one button, for table rows, cards and the top bar
intent: [dropdown, kebab menu, context menu, row actions, right click, submenu, user menu, menu, dropdown menu, more actions, overflow menu, action menu, view options]
uses: [focus, Popover, Button, Icon, Kbd, place, format, listbox, shortcuts]
livewire: false
status: ready
laws: [flow, hicks-law, law-of-similarity, serial-position-effect]
---

# Menu

A list of actions on `Popover` (role `menu`): a press outside or Escape closes it and the focus returns to the
trigger (a press into another field leaves it there). The default trigger is a ghost "more" button; bring your own through the `trigger` slot. `ContextMenu`, in
the same folder, opens the same list on the thing itself: with the right button, the menu key or a finger that rests.

## When to use it

- Several actions on one thing without room for a Button each. Entries can also be links.
- What a list shows and how it is sorted: ticks that stay open, one choice out of a few.
- An action that cannot be done now belongs in it too, disabled, with the reason as its `hint`.

## Use something else when

- One or two actions with room for them: [Button](../Button/Button.md).
- Choosing a value in a form: [Select](../Select/Select.md), or [Combobox](../Combobox/Combobox.md) for more
  than about 15.
- Entries that the server has to be asked for (a person to hand something to): [Combobox](../Combobox/Combobox.md),
  which searches and says while it is loading. A menu opens with what it has.
- Fields, filters or text in the panel: [Popover](../Popover/Popover.md).
- Any action of the application by its name:
  [CommandPalette](../blocks/CommandPalette/CommandPalette.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `menu.ts` | to write the entries | their types |
| `Menu.vue`, `ContextMenu.vue`, `MenuList.vue`, `MenuRow.vue` | only to change it | the opening; keys, pointer and the menu behind an entry; a row |
| the cards of `Popover`, `Button`, `Kbd`, [shortcuts](../shortcuts.md) | when their props show up here | what the composed pieces do |

Do not load:

| Skip | Why |
|------|-----|
| `Menu.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<Menu :label="t('ui.actionsFor', { row: invoice.number })" :items="[
  { label: 'Open', icon: 'external-link', to: `/invoices/${invoice.id}` },
  { label: 'Edit', icon: 'pencil', disabled: invoice.sent, hint: invoice.sent ? 'A sent invoice is corrected by a credit note' : undefined, run: edit },
  { label: 'State', icon: 'flag', detail: invoice.state, items: [{ single: true, items: states }] },
  { label: 'Void', icon: 'ban', danger: true, action: 'voidInvoice', run: askToVoid },
]" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `MenuEntry[]` | required | items and groups, see below |
| `align` | `start \| end` | `end` | which edge of the menu lines up with the trigger; `end` for row menus at the right |
| `label` | `string` | `ui.actions` | accessible name of the default trigger and of the menu |
| `modelValue` | `boolean` | `false` | open state, `v-model`; works without it too |

### ContextMenu

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `items` | `MenuEntry[]` | required | the same as in the `Menu` somebody can see on that thing |
| `label` | `string` | `ui.actions` | accessible name of the menu |
| `modelValue` | `boolean` | `false` | open state, `v-model` |

`<ContextMenu :items="items" v-slot="{ open }"><li :data-marked="open || undefined">...</li></ContextMenu>`: its slot
takes one element, the thing itself, and says while the menu is open, so that the thing can be marked.

### An item (`MenuItem`)

| Field | What |
|-------|------|
| `label` | the text; `'-'` draws a line |
| `icon` | an `IconName`. As soon as one item has one, all texts stand behind that column |
| `hint` | a second line: what it does, or on a disabled item why it cannot be done now |
| `keys` | its shortcut in the notation of `shortcuts`, drawn at the end; register it with `useShortcuts`. One that is a single letter also works in the open menu, before the search by letters, unless the person turned such keys off: take one with which no other entry begins |
| `detail` | at the end of the row: a count, or what is set now ("State, Waiting") |
| `danger` | it destroys something: red, and a line sets it apart, also in a group; not among the values of a `single` one |
| `disabled` | can be reached and read, does nothing |
| `action` | the livewire call name, rendered as `data-action` |
| `to`, `run` | where it leads, or what it does, `() => void`. A link runs its `run` as well; an item with `items` has neither. The menu closes first |
| `checked` | on or off, with a tick; the menu stays open, so that several can be set. It shows what the page says: `run` changes that, so build `items` in a `computed` |
| `items` | a menu behind it. One level: what lies deeper is not found |

A group is `{ heading?, single?, items }`: it stands between lines, under its heading. With `single` every item
says `checked`, true for one of them, and choosing another closes the menu:
`states.map(name => ({ label: name, checked: name === state.value, run: () => { state.value = name } }))`.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `trigger` | `{ open, toggle, expanded }` | your own button: `<Button v-bind="expanded" @click="toggle">`; `expanded` carries `aria-expanded`, `aria-haspopup` and `aria-controls` |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `boolean` | it opened or closed |

Each item runs its own `run` or follows its `to`.

## Exposes

`toggle()` and `close()`, to open it from somewhere else. A shortcut calls `open()`: the first entry has the mark, and Enter takes it.

## Keys

| Key | What |
|-----|------|
| Enter, Space, ArrowDown on the trigger | opens it, first item. In a menu that is one choice: the chosen one |
| ArrowUp on the trigger | opens it, last item |
| ArrowDown, ArrowUp, Home, End | from item to item, round at the ends, disabled ones too |
| letters | the next item that starts with them, else one with a word that does ("cran" finds "2604 Crane rails"); what comes within half a second is one word |
| ArrowRight, Enter | into the menu behind the item; ArrowLeft or Escape back. Mirrored from right to left |
| Escape, Tab | closes it; Tab goes on behind the trigger |
| Menu key, Shift F10 | a `ContextMenu`, at the element that has the focus |

## Motion

The panel is Popover's: it grows out of the trigger, or out of the pointer. A tick comes in `--ui-duration-fast`. The mark on
the current row never moves or fades, and the menu behind an item comes at once by key, after 120 ms of rest by
pointer. In place of the list it comes from its side.

## Agent

Every item that changes data has `action`; it becomes `data-action` on the entry (D23). The entries are in the
page while the menu is closed, but nothing can be pressed there before it is open: first the trigger, then the item in front of a menu behind it, whose entries may come only then. The menu is `role="menu"`, its entries `menuitem`,
`menuitemcheckbox` or `menuitemradio`, named by `label` and `detail`.

## Gotchas

- A destructive item does not act directly where Undo is not possible: its `run` opens a `Dialog` with
  `variant="danger"`. The menu closed first, so the dialog gives the focus back to the trigger, and if the row
  goes, the next one has it.
- One mark for pointer and keys: the row under the pointer has the focus. Opened by pointer, none has it.
- On touch screens, below 48rem and where neither side of the menu has room the menu behind an item takes the place of the
  list, by a press, with a way back.
- `items` may change while the menu is open: the mark stays with its item, and where that is gone nothing has it. Labels
  tell the items apart, so no two in a menu are the same.
- Longer than 24rem it scrolls, ends within a row and fades where it goes on; `--ui-popover-h` changes that. More than about 15 values want
  a search: `Combobox`.
- `ContextMenu` is a shorter way, never the only one: nobody sees that it is there. In a field, and with Shift,
  the browser's own menu opens. On touch it takes the resting finger, so not on something that is lifted that
  way ([drag](../drag.md)).
- Placement, following and light dismiss are `Popover`'s; see its card.
