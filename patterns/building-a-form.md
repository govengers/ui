---
name: Building a form
tier: pattern
line: Edit and create forms, their errors, and which control for which choice
intent: [validation, field errors, inline edit, edit form, create form, save changes]
uses: [DetailForm, LiveForm, Field, Input, Select, RadioGroup, SegmentedControl, Combobox, TokenField, ValuePicker, Textarea, Checkbox, Switch, Slider, ActionBar, Dialog]
livewire: true
status: ready
---

# Building a form

Forms are a stack of `Field`s, one control each, with the actions after the fields. The server
validates; the form shows `ApiError.fields` next to the field that failed.

## Edit an existing record

`useLiveForm({ target: live['customers.item'], params: { id }, call: calls.updateCustomer })`
gives `fields` (the editable copy), `errors`, `dirty`, `save()`. `DetailForm` renders it: title,
the Fields in the slot, the `ActionBar` with Cancel and Save (`type="submit"`,
`data-action="updateCustomer"`). Save sends only touched fields; a push from another user refills
only untouched ones and lists touched fields whose server value changed in `conflicts`.

## Create a record

A `Dialog` with the same Fields, a local reactive object, and `form`, `busy`, `error` of `useSubmit`
around `connection.call(calls.createCustomer, {}, body)`: Enter sends, `errors` go to the Fields, and
typed text is not lost without a question. Close on success. No local insert: the push renders the
new row.

## Rules

- Every control has a `name` equal to the API field; the error map and the agent both key on it.
- Native validation first (`required`, `type="email"`, `min`, `max`); server errors second.
- One primary action per form; `danger` only for destructive ones, behind a confirm `Dialog`.
- The `ActionBar` comes after the fields in DOM order, or it does not stick.
- Never disable the submit button while invalid; let the user click and see the errors.

## Which control for a choice

| The user chooses | Control |
|------------------|---------|
| one of 2 to 5, a word or two each | `SegmentedControl` with `block` in a `Field group` |
| one of up to about 5 that need a line, a price or a picture | `RadioGroup` in a `Field group`, with a default selected; compared with each other: `layout="cards"` |
| one of about 6 to 15, known in advance, or with long labels | `Select` |
| one of more, or a record from the server | `Combobox` |
| a value of a record that is changed where it is read, at once and without a form | `ValuePicker` |
| a number whose feel counts more than the figure, or a range from and to | `Slider`; an exact figure stays an `Input` with `type="number"` |
| a free value, with suggestions | `Input` with `list` and a native `<datalist>` |
| several values that all have room, up to about 7 | `Checkbox` group in a `Field group` |
| several of more, from the server, or new words | `TokenField` |
| what a list shows | `FacetFilter` |
| on or off, saved with the form | `Checkbox` |
| on or off, applied at once | `Switch` (NN/g, toggle switch guidelines) |

The counts are rules of thumb: how well the user knows the options matters more than their number.
On a phone the native picker of a `Select` serves a short list better than a list in the page. A
`<datalist>` holds text only: it cannot tie a label to an id, nor show loading or a failure, so a
record is never chosen with one.
