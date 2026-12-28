---
name: OptionList
tier: primitive
group: Modules
line: The open list behind Combobox, TokenField and ValuePicker, to build another picker on
intent: [custom picker, option list, listbox popup, multi select list, searchable list, create option, results panel]
uses: [Avatar, Button, Field, focus, Icon, Kbd, listbox, media, place, Sheet, shortcuts, Skeleton, submit]
livewire: false
status: ready
laws: [hicks-law, doherty-threshold, postels-law]
---

# OptionList

What stands open when somebody chooses: rows with groups, icons, a hint and a second line, the typed
words marked, and what stands there instead of rows. `useOptions` holds what happens in it, `OptionList`
draws it, `OptionPanel` opens it beside a field or, on a phone, as a sheet from the bottom.

## When to use it

- Another way to pick than the three that exist: a list that stays open in a side panel, a picker in a
  toolbar, a field of your own that drives a list.

## Use something else when

- One value in a form: [Combobox](../Combobox/Combobox.md), or [Select](../Select/Select.md) for a
  short list.
- Several values in a form: [TokenField](../TokenField/TokenField.md).
- A value that is changed where it stands, one or several: [ValuePicker](../ValuePicker/ValuePicker.md).
- A list of actions: [Menu](../Menu/Menu.md).
- Searching the whole application: [CommandPalette](../blocks/CommandPalette/CommandPalette.md).
- Records to read, sort and open: [Table](../Table/Table.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `options.ts` | to use it: its types; to change it: read | the rows, the keys, what becomes of a text that is left |
| `search.ts`, `left.ts`, `phone.ts` | to use them: skim | asking the server; what a field says about a text it was left with; when a list is a sheet |
| `coming.ts` | for several with `create` or `search`: skim | words that are shown at once and become values when the server has answered |
| `OptionList.vue`, `OptionPanel.vue` | to use them: skim; to change them: read | what is drawn and where |
| the card of `listbox` | always | `ListOption`, what a row can hold |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `OptionList.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## useOptions

`useOptions(source, hooks)` answers the state every part reads: `open`, `rows`, `active`, `take(index)`,
`keydown(event)`, `find(value)` and what is commented in `options.ts`.

| Source | What |
|--------|------|
| `options` | the whole list; filtered here |
| `search` | `(text, signal) => Promise<{ options, total? }>`: asks the server; wins over `options`. Only the newest answer counts. Put options that have exactly this name first: beyond the answer nobody can tell that there are two |
| `create` | `(text) => ListOption`, or a promise of it: a last row offers what was typed and is not there. What it throws is said under the row |
| `none` | a first row that takes the value away; its option has the value `''` |
| `selected` | the options of chosen values that `options` does not hold. What is chosen and not among the first 50 rows stands on top |

| Hook | What |
|------|------|
| `values()` | what is chosen now |
| `take(option, pressed)` | a row was taken: change the value, close or stay open. `pressed`: by a press on the row, not by a key in the text |
| `close()` | how your piece closes when that is more than the list being gone: the focus goes back, an event is sent. Call `list.close()` in it |
| `several` | the chosen ones of a long list stand on top when it opens |
| `chosenFirst()` | with `several`: `false` keeps them in their place, for a field that shows them itself |
| `ahead(word, mark)` | with `several`: Enter or Tab before the answer hands you the word, and the text is free for the next one. A comma or semicolon ends a word then, too, and is the `mark`. Look up what it means with `firstOption(answer, word)`. Without the hook the list waits and takes the first row |
| `standing` | it stands open in a menu or on a page (you call `show()` once): Escape empties its search, else it is left to what is around it |
| `coming()` | words that are still being made or looked up, for a list that covers its field: they turn below the chosen ones, and `arrived(options)` leaves them there |

```ts
const list = useOptions(props, {
  values: () => (props.modelValue === null ? [] : [props.modelValue]),
  take: (option) => { emit('update:modelValue', option.value); list.close() },
})
```

For a list that hangs on a text field: call `list.leave()` when the field is left. A text that names one
option takes it, `leave('first')` the first one it finds, now or when the server has answered (`waiting`).
Any other text is `left`, and `useLeftText(input, list, shown)` makes the field say so; `shown` answers what
the field shows, for a form that is reset. `useOtherValue(values, other)` tells a value the page set from
one the field sent: what is still waited for belongs to the old one, so call `list.hold()`, or `list.close()`
where the text belongs to it, too. What somebody typed and left then stays as `left`. Its `latest()` holds what the field has just sent, for two answers at once.

What a whole name means is decided once, for the rows and for a word that was faster: `namedOption(answer, name)`
is the one option that has it, `null` when it does not say who (two have it, nobody of them can be chosen), and
`firstOption(answer, text)` that one, else the first row.

`typeInto(list, event)` of `left.ts` is the `input` listener of your field, `fromFooter(list, input, event)` its Escape
in the foot of the list. The field is left when the focus leaves field and panel, not the field alone.

## OptionList

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `list` | `OptionListState` | required | what `useOptions` answered |
| `label` | `string` | required | the name of what is chosen: "Status" |
| `several` | `boolean` | `false` | every row has a box to tick |
| `partly` | `(string \| number)[]` | none | values only some of the records behind it have: a dash in the box |
| `keys` | `outside \| search \| list` | `outside` | `outside`: a field of yours has the focus and calls `list.keydown`. `search`: a search field on top. `list`: the rows themselves, letters jump |
| `placeholder` | `string` | `ui.search` | of the search field |
| `shortcut` | `Keys` | none | the key that opened it, shown beside the search field |

It exposes `focus()`, `select()` and `status`, the sentence for a `role="status"` of your own field.

## OptionPanel

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `open` | `boolean` | required | |
| `anchor` | `() => HTMLElement \| null` | required | the field it grows from |
| `title` | `string` | required | of the sheet; the name of the panel |
| `sheet` | `boolean` | `false` | from the bottom instead; `useSheet(open, long)` of `phone.ts` answers when |
| `matchWidth` | `boolean` | `false` | as wide as the field. Without it, and under a field narrower than 16rem: as wide as the longest row, up to 24rem |
| `align` | `start \| end` | `start` | |
| `role` | `dialog` | none | when the focus moves into it |
| `done` | `boolean` | `false` | a Done button under the sheet, when it stays open while several are chosen |

| Event | Payload | When |
|-------|---------|------|
| `close` | `'outside' \| 'lost' \| 'sheet' \| 'done'` | a press elsewhere; the field is gone from the screen; the sheet was put away; its Done was pressed |
| `opened` | none | it stands, the focus may go in |
| `gone` | none | it is off the screen: call `list.gone()` |

| Slot | Content |
|------|---------|
| default | the `OptionList`, or what else is picked from |

`OptionFace` draws what stands before the words, in a row and in a closed field alike.

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `option` | `ListOption` | required | its `avatar` or `icon` |
| `place` | `person \| icon` | none | keeps the room when this option has neither |
| `small` | `boolean` | `false` | in a token: one letter, two do not fit into a circle this small |

## Slots

Of `OptionList`; `OptionPanel` takes the list itself.

| Slot | Content |
|------|---------|
| `option` | instead of the words of a row; scope `option`, `active`, `chosen` |
| `footer` | under the rows, what is no row: a date field, a link |

## Keys

| Key | What |
|-----|------|
| up, down | move, around the ends, past disabled rows |
| Page up, Page down | go on by six rows, and stop at the ends |
| Enter | takes the active row; before the answer, the first one when it is there; asks again after a failure. A name that two have, or one who cannot be chosen, makes no row active: the arrow says who is meant |
| Space, Home, End, letters | only with `keys="list"`: take, go to an end, jump. When the focus comes in and no row is active, the first one is |
| Escape | closes the list and nothing around it; one that is `standing` empties its search and leaves the next Escape to what is around it |

## Motion

The panel grows out of its field and is gone faster than it came. Rows change at once: they answer
typing. Old rows step back when an answer takes longer than `--ui-loading-delay`.

## Agent

Rows are `[role=option][data-value="..."]`, the row that makes a new one `[data-create]`. What is chosen says
`aria-selected`; with `several` it is `aria-checked`: `true`, `false`, or `mixed` for `partly`. The attribute is text:
do not mix `1` and `"1"` as values of one list, there they read alike.

## Gotchas

- `useOptions` reads its source again and again: hand it the props of the piece, not a copy.
- A list that goes on ends inside a row, whatever headings and second lines stand above it: `cut()` in
  `OptionList.vue` measures it once it is shown and with every new set of rows. It does not fade: grey is a row
  that cannot be taken.
- Old rows stay while the next ones are looked for. No key takes one of them, a press does: it means what was seen.
- A press on a row brings the focus to its list, so Enter goes on there and not in another one that had it. With
  `keys="outside"` your field keeps it.
- Taking a row calls off the new one that is still being made: the last choice counts.
- 50 rows are drawn at most, with "The first 50 of 120" under them. Typing narrows, nothing pages.
- A value that is in no list is shown as itself. For its label pass `selected`.
- Rows are ordered when the list opens and stay there while it is open, also those just ticked.
- The open flag is the list's own, `list.open`: a second one beside it stays open after Escape.
- It opens where the chosen row stands, in the middle of the box.
- While something is typed only the active row has a ground; the chosen one keeps its check.
- One that is `standing` shows a focus ring; in a panel that has just opened the caret or the active row says
  where the keys go.
- Take the row by its index with `take()`, never by calling your own handler: it knows disabled rows,
  the row that makes a new one, and what to remember.
- The panel is a manual popover: Escape and Tab are your field's. On a phone the sheet has the focus.
