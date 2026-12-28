---
name: DetailForm
tier: block
group: Input
line: Edit form of one record, with a bar that names what changed, saves it, or takes a discard back
intent: [edit record, unsaved changes, record form, detail form, edit form, form card, save and cancel, save bar, live edit form, form section, form layout, discard changes, error summary]
uses: [ActionBar, Button, Card, EmptyState, Icon, LiveForm, Skeleton, focus, format, shortcuts, submit]
livewire: false
status: ready
laws: [flow, law-of-proximity, parkinsons-law, peak-end-rule, serial-position-effect, zeigarnik-effect]
---

# DetailForm

The edit form of a record that exists: your Fields on a card and a bar at its end that says where the
form stands. It comes into view with the first change and names it, leads to every field that was refused,
says when it was saved, and brings discarded edits back. Beside the label of a changed field stands what it
was, and a press puts that back. What a colleague changes meanwhile stands at the field it is about. The state is a `useLiveForm` result.

## When to use it

- An existing record is edited in place.
- Settings: one per topic, each with its own Save.

## Use something else when

- The fields need another frame: [LiveForm](../LiveForm/LiveForm.md) with your own Fields.
- A new record: [Dialog](../../Dialog/Dialog.md), or [Sheet](../../Sheet/Sheet.md) from about four
  fields on.
- A task in several steps: [Stepper](../Stepper/Stepper.md).
- Reading a record without editing it: [DetailDrawer](../DetailDrawer/DetailDrawer.md). One value of it,
  changed where it stands: [ValuePicker](../../ValuePicker/ValuePicker.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| the card of `LiveForm` | to make the state | `useLiveForm` and its options |
| `DetailForm.vue`, `FormState.vue` | to use it: skim; to change it: read | the behaviour, the words of the bar |
| `FormSection.vue`, `FormRow.vue` | for a longer form: skim | its parts, fields side by side |

Do not load:

| Skip | Why |
|------|-----|
| `DetailForm.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<DetailForm :form="form" title="Delivery address" action="updateCustomer">
  <template #default="{ fields, errors }">
    <Field label="Street" :error="errors['street']"><Input v-model="fields.street" name="street" /></Field>
    <FormRow split="7rem 1fr">
      <Field label="Postal code" :error="errors['postalCode']"><Input v-model="fields.postalCode" name="postalCode" /></Field>
      <Field label="Town" :error="errors['city']"><Input v-model="fields.city" name="city" /></Field>
    </FormRow>
  </template>
</DetailForm>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `form` | `LiveFormState<Item, Patch>` | required | what `useLiveForm` returned |
| `action` | `string` | required | the update call's name, the Save button's `data-action` |
| `title` | `string` | none | the heading of the card. Without it there is no card: the slot brings its own |
| `description` | `string` | none | a line under the title |
| `saveLabel` | `string` | `ui.save` | |
| `rows` | `number` | `4` | how many fields the placeholder has while the record loads |
| `row` | `boolean` | `false` | the Fields in the slot are `row`s: the placeholder has its names beside the fields, too |
| `sticky` | `boolean` | `true` | the bar stays in view while there is something to save. `false` for a short form beside others |
| `show` | `Record<string, (value) => string>` | none | how a colleague's value reads, by field name, where it is a code, cents or an id |

`FormSection` parts a longer form: `title`, `description`, the fields in its slot. The heading stands beside
them from 40rem on, above them below that. `FormRow` puts what belongs together side by side, `split` are its
columns (`7rem 1fr`); under 14rem of its own width one stands below the other.

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| default | `{ fields, errors }` | one `Field` per field: `v-model="fields.name"`, `:error="errors['name']"`, `name="name"` |
| `danger` | | in the bar, far from Save: delete. It comes with the record: nobody deletes what is not known yet |

## Events

| Event | Payload | When |
|-------|---------|------|
| `saved` | none | a save went through, and its record still stands here. The bar says so, a toast is not needed |
| `discarded` | none | Discard was pressed; its Undo stands in the bar for 8 seconds |

## What the bar says

| State | Words | Buttons |
|-------|-------|---------|
| untouched | nothing; its line keeps its place | Save, quiet. A press says "Nothing has changed" |
| changed | "Changed: Street and Town": a press on a name goes there; of more than three the rest is "3 more", and a press shows their names | Discard, Save |
| refused | "Still to correct: Name and Email", also of one alone | Discard, Save |
| a colleague changed the same field | "Also changed by somebody else: Country"; after a press on Save "Not saved. Choose first: Country" | Discard, Save |
| deleted meanwhile | "This is no longer there." and what was typed stays on the page | Discard, Save |
| the read broke off | why, with Retry; what was typed stays | Discard, Save |
| not sent | why, in a sentence | Discard, Save |
| saved | "Saved at 14:02", until the next change | Save, quiet |
| discarded | "2 changes discarded" with Undo, also where the record is gone | Save, quiet |

## Keys

| Key | Does |
|-----|------|
| Enter | in a field of one line: saves |
| Ctrl or Cmd and S | saves, while the focus is in the form |
| Tab | from field to field, then Discard and Save; the names of wrong and contested fields in the bar are on its way, those of changed ones only on the way back (Shift and Tab) |

## Motion

The bar comes up from the edge with the first change and goes back when it is saved ([ActionBar](../../ActionBar/ActionBar.md)).
Its words fade over. Nothing on the page moves for it.

## Texts

`ui.save`, `ui.discard`, `ui.undo`, `ui.retry`, `ui.barSaving`, `ui.formChanged`, `ui.formNothing`, `ui.formSavedAt`,
`ui.formDiscarded`, `ui.formCheck`, `ui.formBoth`, `ui.formDecide`, `ui.formMore`; at the fields those of `LiveForm`.

## Agent

Save is `type="submit"` with `data-action` = the call's name: drive mode fills the fields by their `name` and pauses
there (D27). Discard has no `data-action`: it changes nothing on the server. The words of the bar are a `role="status"`.

## Gotchas

- Do not disable the fields while it saves: they stay as they are, and what is typed meanwhile goes with the next save.
- The names in the bar are the labels of the Fields. A field that is not on the page is named as in the patch, and its
  name is only a word: there is no way to it. One in a closed Disclosure opens it.
- A refusal shows at the Field of the same `name`. One without a control on the page is said in the bar.
- Leaving with unsaved edits asks in a dialog that names them, with "Save and leave". Nobody is asked with
  `leaveGuard: false`, for a change of the query, or after `form.reset()`.
- The bar is the end of the card and brings its padding: over the fields it reaches from edge to edge. With a
  FormSection inside, the title stands above the parts, whatever the look does with card titles.
- What is typed while "Save and leave" runs is not lost: the page stays until that is saved, too.
- `form` may become another one while the form stands, or the same one get another record: nothing of the last one is kept, no Undo either, and the question before
  leaving is about the one on the page.
