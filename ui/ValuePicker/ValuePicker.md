---
name: ValuePicker
tier: primitive
group: Input
line: A value changed where it stands, in a cell or a row of facts: text at rest, a list on a press or a key
intent: [inline edit, status picker, assignee picker, label picker, change status in a table, property picker, cell editor, pick several]
uses: [fit, focus, Icon, listbox, OptionList, shortcuts, Tooltip]
livewire: false
status: ready
laws: [fittss-law, hicks-law, jakobs-law]
---

# ValuePicker

A value that is text until somebody wants to change it. A press on it, or the key of its kind of data,
opens a list of what else it can be, with a search field when the list is long. One value or several, with
icons, people, hints, a row for "Nobody", a row that makes a new one. The change is made at once: there is
no Save.

## When to use it

- One field of a record that is changed all day, without opening a form: status, person, priority, labels.
- In a cell of a [Table](../Table/Table.md), in a row of facts, in the bar over chosen rows.
- A choice with consequences that belong beside it: the hours of each week, in the `option` slot.

```vue
<dl>
  <div><dt>Status</dt><dd><ValuePicker v-model="order.status" label="Status" :options="statuses" shortcut="s" /></dd></div>
  <div><dt>Person</dt><dd><ValuePicker v-model="order.person" label="Person" :options="people" none="Nobody yet" /></dd></div>
</dl>
```

## Use something else when

- In a form that is filled in and sent: [Select](../Select/Select.md), or
  [Combobox](../Combobox/Combobox.md) for a long list.
- Several values in a form, or found by typing alone: [TokenField](../TokenField/TokenField.md).
- Actions on a record: [Menu](../Menu/Menu.md).
- Narrowing a list: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).
- Two to four views of the same thing: [SegmentedControl](../SegmentedControl/SegmentedControl.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ValuePicker.vue` | to use it: skim; to change it: read | the value at rest, focus and keys |
| the card of `listbox` | always | `ListOption`, what a row can hold |
| the card of `OptionList` | to change the open list | the rows, the search and the panel |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ValuePicker.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string \| number \| null`, or an array of values | required | an array takes several |
| `label` | `string` | required | what the value is: "Status", in a table "Status of WO-2318". It names the button, the list and the key |
| `options` | `ListOption[]` | none | the whole list |
| `search` | `(text, signal) => Promise<{ options, total? }>` | none | asks the server; wins over `options`; `''` asks for the first records |
| `selected` | `ListOption`, or an array | none | the options of chosen values that `options` does not hold: with `search`, always |
| `create` | `(text) => ListOption`, or a promise | none | a last row makes what is typed and not there |
| `none` | `string` | none | a first row that takes the one value away: "Nobody yet". It emits `null` |
| `placeholder` | `string` | `none`, else `ui.notSet` | what stands there while nothing is chosen |
| `mixed` | `boolean` | `false` | one value for several records at once that differ in it: no row is chosen, and `none` is a change as well. `modelValue` is `null`; say it with `placeholder` or the slot `value`, as "Several people" |
| `partly` | `(string \| number)[]` | none | for several records at once: the values only some of them have. Also `v-model:partly` |
| `shortcut` | `Keys` | none | opens it from anywhere on the page, and is listed in the [ShortcutSheet](../ShortcutSheet/ShortcutSheet.md) |
| `name` | `string` | none | the agent's handle (D23) |
| `outline` | `boolean` | `false` | a line around it, for a bar; as high as a Button `size="sm"` |
| `disabled` | `boolean` | `false` | |
| `readonly` | `boolean` | `false` | the value as text, no button |
| `align` | `start \| end` | `start` | the edge the panel shares with the value; `end` in a column of figures, where the words then stand on its edge |

## Slots

| Slot | Content |
|------|---------|
| `value` | instead of the closed value; scope `options`, the chosen ones. The button is then named by the `label` and what the slot shows; an `aria-label` replaces both |
| `option` | instead of the words of a row; scope `option`, `active`, `chosen` |
| `footer` | under the rows, what is no row: a date field for any other day |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | a value, `null`, or the new array | a row was taken |
| `update:partly` | `(string \| number)[]` | a value that some had is now set or taken away for all |
| `close` | none | the list closed, after the value was told: the moment to send several at once |

## Exposes

`open()`, `close()`, `focus()`.

## Keys

| Key | List closed | List open |
|-----|-------------|-----------|
| its `shortcut` | opens it, wherever the focus is on the page | goes into the search field |
| Enter, Space | opens it | Enter takes the active row; Space too, without a search field |
| up, down | opens it | move |
| Page up, Page down | the page's | go on by six rows |
| letters | | jump to a row, or search |
| Tab | moves on | closes it and moves on from the value; in a sheet, and into and inside a `footer`, it goes on as anywhere |
| Escape | not handled | closes it and nothing around it; the focus is back on the value. A field in the `footer` takes back what was typed first |

## Motion

The panel grows out of the value. The chevron comes when the pointer is near, and stands there always on
a touch screen, where nothing comes near.

## Agent

The button is named "Status: In progress". Attributes such as `data-action` land on it; the rows are
`[role=option][data-value="done"]`. Click the button, then the row.

## Gotchas

- The page makes the change at once and takes it back when the server refuses: show the new value, and
  a [Toast](../Toast/Toast.md) with the reason. [undo](../undo.md) offers the way back.
- Of several values two are named, three people are shown, and the rest is counted. All of them, a value
  that is cut, or else its key stand in a tooltip.
- A list of several stays open. Send the values on `close`, or each one as it comes.
- A new one that is still being made holds the list open, and so does Enter on a word the server still looks for:
  it is in the value before `close`, and what comes to nothing is said in the list. Escape waits for nothing.
  Taking another row meanwhile calls it off: the last choice counts.
- Of several a new one turns among the chosen ones, and the next word can be typed. When the server refuses it, it
  goes back into the text; where the next word stands there already, a line says which one was not added and why.
- One that stays on the page while the record changes gets `:key="record.id"`: another value from the page
  calls off what is being made, but two records can have the same one.
- With a `shortcut` say which record it changes: the page shows one, or follows the row that has the focus.
- `disabled` and `readonly` close a list that is open.
- At rest its text stands on the edge of the text around it, and its ground reaches 8 px past it. A parent
  that cuts what hangs over cuts the ground, too: give it that much padding.
- On touch it takes the finger on 44 px, and its ring and ground stay 32 px high, clear of the line above.
- Up to 7 options there is no search field, and letters jump. On a phone a longer list is a sheet.
- `partly` alone changes nothing: put the value of all records into `modelValue`, those of some into
  `partly`, and work out what each record gets from the two events.
- The component is generic: a template ref is `useTemplateRef<{ open: () => void }>('picker')`.
