---
name: CommandPalette
tier: block
group: Frame
line: One field behind Cmd or Ctrl and K that finds records, places and commands by name
intent: [quick search, global search, ctrl k, jump to, command palette, command menu, cmd k, spotlight search, quick actions, run a command, recent items]
uses: [Button, EmptyState, Icon, Kbd, agent, focus, listbox, modal, shortcuts]
livewire: true
status: ready
laws: [hicks-law, jakobs-law, paradox-of-the-active-user, serial-position-effect]
---

# CommandPalette

One field for everything that has a name. Empty, it offers what was opened last, the areas of the application and the commands,
with their keys. A typed text finds records in every group and commands by the beginnings of their words, and the nearest hit
stands on top, where Enter is. The window keeps its size, the list changes once per text, and a server that is slow comes in
below what stands there already, so nobody presses a row that has just moved. On a phone it fills the screen above the keyboard.

## When to use it

- People know what the record or the command is called and want to get there without the mouse.
- Once per application, in the shell: one text searches several kinds of records.

## Use something else when

- Narrowing the list on the page: the search box of [SearchTable](../SearchTable/SearchTable.md).
- One record as the value of a field: [Combobox](../../Combobox/Combobox.md).
- The actions of one row: [Menu](../../Menu/Menu.md).
- Reading which keys there are: [ShortcutSheet](../../ShortcutSheet/ShortcutSheet.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `palette.ts` | always | the types of a group and a command |
| `CommandPalette.vue`, `rows.ts`, `search.ts` | to change it | the dialog, the order of the rows, the searching |
| the cards of `Kbd`, `shortcuts`, `agent` | when their props show up here | the notation of keys, the actions of a page |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `CommandPalette.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `groups` | `PaletteGroup[]` | `[]` | the kinds of records, in their order; `searchGroup` builds one from a list read |
| `nav` | `NavEntry[]` | `[]` | the same list as `AppShell`'s: its areas stand first, under "Go to". An entry may have `keys` |
| `commands` | `PaletteCommand[]` | `[]` | things to do, and places that are in no navigation; what the open page bound with `useAgentAction` comes by itself, called what the button with that `data-action` says |
| `otherwise` | `(text: string) => PaletteCommand[]` | none | what to do with a text nothing matches: "Create the customer ..." |
| `v-model:open` | `boolean` | `false` | the keys, Escape and Cancel drive it too |
| `hotkey` | `Chord` | `mod+k` | opens and closes it, also from a field; `''` for none. It is in the list behind "?" |
| `placeholder` | `string` | `ui.paletteSearch` | what can be found: "Search customers and orders". Under 30 characters, or a phone cuts it |
| `initialText` | `string` | `''` | what the field holds when it opens, selected, so that the next letter replaces it |
| `storageKey` | `string` | `ui.palette.recent` | localStorage key prefix of the last 6 picks, the identity is appended; `''` keeps none |
| `inline` | `boolean` | `false` | open in the page flow, no modal; docs and previews only. `--ui-palette-h` sets its height |

A group, a result, a command:

```ts
searchGroup({
  key: 'orders', label: 'Orders', icon: 'receipt-text', target: live.orders, limit: 5,
  result: (order) => ({ id: order.id, label: order.number, hint: order.customerName, detail: money(order.total), also: [order.reference], to: { name: 'order', params: { id: order.id } } }),
  all: (text) => ({ name: 'orders', query: { search: text } }), // the row "Show all 34"
})
const commands = computed<PaletteCommand[]>(() => [
  { id: 'new', label: 'New order', icon: 'plus', keys: 'c', words: ['create'], to: { name: 'orders.new' } },
  { id: 'theme', label: 'Theme', detail: 'Dark', items: [{ id: 'light', label: 'Light', run: () => set('light') }, { id: 'dark', label: 'Dark', checked: true, run: () => set('dark') }] },
  { id: 'delete', label: 'Delete this draft', danger: true, action: 'deleteDraft', run: remove },
])
```

- `search` answers `{ results, total }` when there are more than it shows. Then `all` makes a row that leads to them; without `all`
  the heading says it: "Runs, 6 of 62".
- `to` on a result is the page it leads to: the row is a link then, and Ctrl, Cmd or the middle button open it in another tab while the
  list stays. A plain press and Enter still tell the page with `@select`, which goes there.
- `hint` stands behind the name and tells records apart; `detail` stands at the end of the row: an amount, what is set.
- `also` is what else the server looks in, the email or the contact. Where a record was found by one of these, that one stands in
  place of the hint; without it a row says nothing about why it is there. Quotation marks around a phrase are left out of that.
- `known` says what a recent pick is today, where the records are in memory: its name may have changed, or it is done and nothing
  opens any more, then it returns nothing and the row goes. Without it a recent pick stands there as it was chosen.
- `searchGroup` asks for five times as many rows as it shows and puts the nearest on top: the whole name, then a whole word of it,
  then its beginning, then the beginning of a word. The server's own order decides between equals.
- A command has `to`, `run` or `items` (one level down). `mutating`: a stray Enter does not start it, its row asks for a second one.
  `danger`: it asks however it was chosen, by a press as well. `action` is the livewire call behind it and takes the place of the
  page's agent action of that name.
- The palette is closed before `run` is called: what came of it, a failure too, the command says itself, with a toast or [undo](../../undo.md).
- `keys` are shown, not bound. The shell binds them from the same lists, with [shortcuts](../../shortcuts.md). Only ways: a key that
  runs a `danger` or `mutating` command would pass over the question the palette asks.

```ts
const ways = computed(() => [...nav.flatMap((entry) => ('items' in entry ? entry.items : [entry])), ...commands.value])
useShortcuts('Go to', () => ways.value.flatMap(({ keys, label, to }) => (keys && to ? [{ keys, label, run: () => void router.push(to) }] : [])))
```

- A group of your own has `search(connection, text, signal)`. It answers an array when everything is in memory, and the list follows
  in the same frame; for a server set `wait: 150`.

## Events

| Event | Payload | When |
|-------|---------|------|
| `select` | `{ group, id, label, hint?, detail?, icon? }` | a record was chosen, found or recent; the page goes there |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `preview` | `{ pick, command }` | beside the list where the window is wider than 48rem and higher than 30rem: what the marked row is. Both are undefined while nothing is marked. It is `inert` and hidden from screen readers, so it may only show what the row says or what is a click away. A long one scrolls under a mouse, not by keys: put what decides at the top |
| `mark` | `{ pick }` | in place of the icon of a record: the `Avatar` of a person, `size="sm"` |

## Keys

| Keys | What happens |
|------|--------------|
| `Cmd` or `Ctrl` `K` | opens it, also while somebody types; closes it. Not over an open dialog |
| `Up`, `Down` | the row before, the next one, round at the ends |
| `Home`, `End` | first and last row, while the field is empty |
| `Enter` | opens the marked row. Pressed before the answer is there, it opens what the answer brings, also when that is a slow group; another letter, an arrow or closing takes it back. After an arrow only the row it chose, if the answer still has it |
| `Escape` | closes it; one level down it goes back up, to what was typed there; a row that asks for the second Enter it lets go |
| `Backspace` | in an empty field one level down: back up |
| `Tab` | round inside, never out of it: what is typed always has a field. From a Button in it an arrow leads back there, on the next row |

## Motion

None, on purpose. It is opened by a shortcut many times a day, stands there in its first frame, and the mark jumps.

## With livewire

Each search is one query per group over the provided pair's connection, no subscription, 150 ms after the last key; a newer text aborts
the older reads. The list is replaced when all groups answered, or 250 ms after they were asked if some did. Who comes later
stands at the end of the list; under it a line says what is still searched, and what could not be or gave no answer for ten seconds, with
a Button that asks those again, and only those.

The end of the connection (logout, 4401) or a new pair (account switch) clears text and results, and the recent picks of the
ended identity leave the storage. That needs a mounted palette: mount it in the shell.

## Agent

The field is `name="palette"`; options of commands carry `data-action` = `action`, results are `role="option"` with their
label as text and `data-record` = group and id, `orders:o-1042`, for a [Tour](../Tour/Tour.md) or an agent that means this one.
A row with an address is a link, every other a `button`; both are options, no stops of the Tab key.
The list is a `listbox`, and the field `aria-expanded`, only while there is an option.

## Gotchas

- Nothing is marked while the field is empty: Enter does nothing until an arrow key. A typed text marks the first row Enter may
  open: a record, a place, a form; before it the one whose whole name was typed, in whatever group. A command with `mutating` or
  `danger` only when nothing else is there. Enter on a `mutating` one asks for a second Enter, for whoever looks for "Sensburg" has typed
  the beginning of "Send reminders"; it runs at once when all of its name was typed, or an arrow or a press chose it.
- A command that is named by its label ("ord" for Orders) stands above the records and follows every letter; one that is only
  described by the text stands below them.
- Give every command a verb or a group: "Orders" alone, among orders, says nothing. While something is typed its group stands before
  it: "Go to: Orders".
- The second press for a command that asks counts from half a second after the first, a double tap is none, and for ten seconds.
- A name and what stands behind it take two lines each before they are cut, four where the list is narrow.
- With nothing to offer, no recent pick, no `nav`, no command, it is its field alone until the first letter. Hand it at least `nav`.
- Mount it once, in the shell: two would both answer the keys.
- A shortcut alone is invisible. Put an opener into the shell's `actions`:
  `<Button variant="ghost" :aria-keyshortcuts="ariaKeys('mod+k')" @click="open = true">Search <Kbd keys="mod+k" hint /></Button>`,
  on a phone the icon alone with a `label`.
- Labels and hints are text, never HTML.
