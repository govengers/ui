---
name: TokenField
tier: primitive
group: Input
line: Several values in one field as tokens, from a list, the server, or made while typing
intent: [tags input, multi select, multi combobox, token field, recipients, tag picker, chips, assign several people, keywords]
uses: [Field, fit, Icon, listbox, OptionList]
livewire: false
status: ready
laws: [postels-law, jakobs-law, millers-law]
---

# TokenField

Several values in one field, each a token with its X: the tags of a document, the people a message goes to,
the words something is found by. They come from a list, from the server, or are new; they stand in the order
they were taken. Nobody waits for the server: a new word and every word of a pasted list is a token at
once, turns until the answer is there, and the text is free for the next one.

## When to use it

- Several values in a form out of more than about 7: recipients, tags, members, skills.
- New words beside known ones, or free words alone: `create` without a list.
- Several records at once: a value that only some of them have is dashed, and is set for all or taken away.

```vue
<Field label="Send to">
  <TokenField v-model="recipients" name="recipients" :search="searchPeople" :selected="known" />
</Field>
<Field label="Tags">
  <TokenField v-model="tags" name="tags" :options="allTags" :create="addTag" />
</Field>
```

## Use something else when

- One value: [Combobox](../Combobox/Combobox.md).
- Up to about 7 that all have room: [Checkbox](../Checkbox/Checkbox.md) over an array.
- Values changed on a record that is being read, without a form: [ValuePicker](../ValuePicker/ValuePicker.md)
  with an array.
- Narrowing a list: [FacetFilter](../blocks/FacetFilter/FacetFilter.md).
- Files: [FileUpload](../blocks/FileUpload/FileUpload.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `TokenField.vue`, `FieldToken.vue` | to use it: skim; to change it: read | the text, the keys, pasting; one token |
| the card of `listbox` | always | `ListOption`, what a row and a token can hold |
| the card of `OptionList` | to change the open list | the rows, the search, the panel, and what is on its way (`coming.ts`) |
| the card of `Field` | when its props show up here | label, hint and error |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `TokenField.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `(string \| number)[]` | required | the values in the order they were taken |
| `options` | `ListOption[]` | none | the whole list; filtered here |
| `search` | `(text, signal) => Promise<{ options, total? }>` | none | asks the server; wins over `options`; `''` asks for the first records |
| `selected` | `ListOption[]` | none | the options of chosen values that `options` does not hold: with `search`, always |
| `create` | `(text) => ListOption`, or a promise | none | makes what is typed and not there. What it throws is said under the row |
| `partly` | `(string \| number)[]` | none | for several records: the values only some of them have. Also `v-model:partly` |
| `placeholder` | `string` | none | shown while there is no token |
| `name` | `string` | none | the agent's handle for the field (D23); always set it in forms |
| `disabled` | `boolean` | `false` | |
| `size` | `sm \| md` | `md` | the height of one line, that of the Button of the same size |

Other attributes (`aria-label`, `required`, `readonly`, `data-*`) land on the `<input>`, `class` and `style`
on the box.

## Slots

| Slot | Content |
|------|---------|
| `option` | instead of the words of a row; scope `option`, `active`, `chosen` |
| `footer` | under the rows, what is no row. Tab goes into it while nothing is typed, Escape comes back |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | the new array | a token was added or removed |
| `update:partly` | `(string \| number)[]` | a dashed value was set for all, or taken away from all |

## Exposes

`focus()`.

## Keys

| Key | In the text | On a token |
|-----|-------------|------------|
| Enter | takes the active row. Before the answer the word is a token at once and becomes the first option found; a text that finds nothing stays. With no text it closes the list, and then sends the form | takes the token away; on the words of a dashed one: gives it to all |
| comma, semicolon | behind a word: what Enter does | |
| Tab | after typing takes what Enter would take, and moves on | moves on |
| Backspace | in an empty text it marks the last token | takes the token away and marks the one before |
| Delete | the text's | takes the token away and marks the next |
| left | at the start of the text it marks the last token | the token before |
| right, End | the text's | the next one, then the text |
| up, down | open the list, move in it | |
| Page up, Page down | go on by six rows in the open list | |
| Escape | closes the list and drops what was typed | closes an open list and goes back into the text; else not handled |
| a letter | | goes on in the text |

## Leaving

A text that names one option takes it. Any other stays, and the field says that nothing is chosen for it:
a form with it is not sent. Escape drops it, and so does discarding the form. The same while a token is
still on its way. Done in the sheet of a phone is leaving, too; its X and Escape drop the text.

What is on its way belongs to the value it was typed for: it is called off when the form is discarded or the
page sets other values. A field that stays on the page while the record changes gets `:key="record.id"`.

## Motion

A new token grows where it stands, the others close up behind one that went; one that comes up from the next line
covers those it passes. A value typed again flashes on the token it already has. The panel grows out of the field and
follows it when a line is added. For free words alone it is there only while a word is typed, and goes at once.

## Agent

Fill the field `name` and press Enter, or click `[role=option][data-value="ada"]`. A token is
`li[data-value]`, its X a button "Remove Adaeze Obi".

## Gotchas

- A `create` that asks the server answers a promise. The value is emitted with the answer; until then the
  token has no X. What it refuses goes back into the text, before what is typed there, and the list or the
  field says why.
- The chosen ones keep their place in the list, ticked: they stand as tokens right above it. In the sheet
  of a phone, which covers them, they come first, and a new one turns below them until it is there.
- The new option must be found later: add it to `options`, or pass it in `selected`. Until the page is
  loaded again the field remembers its label by itself.
- With `readonly` or `disabled` the tokens are plain words with commas, and wrap: there is nothing to do with one.
- `required` is met by one token, not by typed text.
- The `<input>` holds only what is being typed: a native form post does not send the values, read `v-model`.
- Pasted text is split at commas, semicolons, tabs and line ends. With `search` each word is looked up by
  its own call, and all become values together; what nobody knows goes back into the text, and so does a
  name that two options have, or that an answer which is not whole (`total`) may have twice.
- A value that is typed again stays; a press on its ticked row takes it away.
- `Lindqvist, Dorothea`: a comma ends the word only when no option has the text with the comma in it.
- Two of one name need a `hint`: with both chosen their tokens say it, "Bo Li, House 9". A name that two have, or
  one who cannot be chosen, is taken by the arrow or a press only.
- A long token goes on in a second line; nothing is cut.
- Up to 7 options drop down on a phone, a longer list or a search is a sheet.
- The component is generic: a template ref is `useTemplateRef<{ focus: () => void }>('field')`.
