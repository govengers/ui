---
name: LiveForm
tier: block
group: Input
line: State of an edit form over a live record that saves only touched fields
intent: [useLiveForm, dirty form, unsaved changes, edit conflict, merge conflict, leave guard, live form, edit form state, touched fields, save only changed fields, patch form, form field errors, warn before leaving, two people editing]
uses: [Button, Dialog, Field, Icon, changed, focus, format, now, submit]
livewire: true
status: ready
laws: [peak-end-rule, postels-law, teslers-law, zeigarnik-effect]
---

# LiveForm

`useLiveForm` in `liveForm.ts`: the state of an edit form over one live record. Save sends only the
touched fields. A field nobody touched follows the server, a touched one keeps the person's text and says
what stood there before, with a way back for this field alone. When somebody else has changed the same
field, `LiveChanges.vue` shows both values at that field and settles it there. `LeaveDialog.vue` asks before unsaved edits are lost.
[DetailForm](../DetailForm/DetailForm.md) draws all of it; this card is for a frame of your own.

## When to use it

- Several people can change the record.
- The page draws the frame itself and still wants errors, saving, conflicts and the question before leaving.
- A switch that is saved as it is pressed, with `leaveGuard: false`.

## Use something else when

- The usual card with Discard and Save: [DetailForm](../DetailForm/DetailForm.md).
- A record that does not exist yet: [submit](../../submit.md), see
  [Building a form](../../../patterns/building-a-form.md).
- A task in several steps: [Stepper](../Stepper/Stepper.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `liveForm.ts`, `LiveChanges.vue` | to use it: skim; to change it: read | the state, the line at a field |
| `LiveBefore.vue` | to change what a changed field says | "was Neubaugasse 62" and the way back; part of `LiveChanges` |
| `leaveGuard.ts`, `LeaveDialog.vue` | to change how leaving is asked about | the guard, its dialog |
| `controls.ts` | to change how a field is found, or how a value reads | by the `name` of its control; the words of its options |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `LiveForm.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## A form of your own

```vue
<script setup lang="ts">
const { form, fields, errors, saving, dirty, ...rest } = useLiveForm({
  target: live['customers.item'], params: () => ({ id: props.id }), call: calls.updateCustomer,
  pick: ({ name, email }: Customer): UpdateCustomer => ({ name, email }),
})
const state = { form, fields, errors, saving, dirty, ...rest }
</script>
<template>
  <form v-bind="form">
    <Field label="Name" :error="errors['name']" required><Input v-model="fields.name" name="name" /></Field>
    <Field label="Email" :error="errors['email']"><Input v-model="fields.email" type="email" name="email" /></Field>
    <LiveChanges :form="state" />
    <LeaveDialog :form="state" action="updateCustomer" />
    <Button type="submit" variant="primary" data-action="updateCustomer" :loading="saving">Save</Button>
  </form>
</template>
```

The `name` of each control is the name of its field in the patch: errors, conflicts and an agent find it by that.

## Props

`useLiveForm` is a composable. Its options:

| Option | Type | Default | Notes |
|--------|------|---------|-------|
| `target` | `LiveTarget<Params, Item>` | required | the live read of the record, `live['customers.item']` |
| `params` | `MaybeRefOrGetter<Params>` | required | `{ id }`; another record refills every field |
| `call` | `MutationTarget<Params, Patch, unknown>` | required | the update (PATCH); same parameters as the read |
| `pick` | `(item: Item) => Patch` | every field | the fields the form edits, so that `id` and `createdAt` stay out |
| `by` | `(item: Item) => string \| null \| undefined` | none | who changed the record last: a conflict names the person |
| `connection` | `MaybeRefOrGetter<LiveConnection>` | the provided pair's | |
| `leaveGuard` | `boolean` | `true` | asks before unsaved edits are lost |

`LiveChanges`:

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `form` | `LiveFormState` | required | what `useLiveForm` returned |
| `show` | `Record<string, (value) => string>` | none | how a value reads, by field name, for a `Combobox`, a `TokenField`, a `MoneyInput`: `{ credit: (cents) => formatCurrency(cents / 100, locale, 'EUR') }`. A text, a `Select`, boxes, radios, a yes or no, a number and a date need nothing |

`LeaveDialog`:

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `form` | `LiveFormState` | required | |
| `action` | `string` | required | the update call's name, for "Save and leave" |
| `save` | `() => Promise<boolean>` | `form.save` | when the page does more than save |

## Returns (`LiveFormState<Item, Patch>`)

| Key | Type | Notes |
|-----|------|-------|
| `form` | listeners | `v-bind="form"` on the `<form>`: saves, puts the focus on the first wrong field unless somebody types on elsewhere, stops at an open conflict |
| `fields` | `Patch` | the editable copy: `v-model="fields.name"` |
| `item` | `ShallowRef<Item \| undefined>` | the record as the server has it now |
| `loading`, `error`, `retry()` | | of the read |
| `touched`, `dirty` | `string[]`, `boolean` | fields that differ from what the server had |
| `errors` | `Record<string, string>` | what the server refused, by field that still holds it: `:error="errors['email']"` |
| `saveError` | `ApiError \| NetworkError` | a failure no field on the page can say, or none any more: `errorText` of [submit](../../submit.md) makes the sentence |
| `saving` | `boolean` | |
| `savedAt` | `number \| undefined` | when the last save went through, in ms; nothing while something is changed |
| `changes` | `LiveChange[]` | `{ name, was }` of each field that only the person has changed, with the server's value |
| `conflicts` | `LiveConflict[]` | `{ name, theirs, by }` of each field both have changed |
| `take(name)`, `keep(name)` | | settles a conflict: with the other value, or with the person's own. `take` also puts one changed field back |
| `pushed` | `string[]` | the untouched fields the last push has changed |
| `save(form?)` | `Promise<boolean>` | sends the touched fields; true when saved, also when nothing was touched; false when another record stands here by then. What was typed while it ran is not saved: ask `dirty` before the form goes away |
| `reset()` | `() => void` | drops every edit; the answer brings them back, and with them a conflict that was open |
| `settle(name)` | | the person left the field; `form` calls it |
| `leave` | ref | who asks before leaving; `LeaveDialog` puts itself there, else the browser asks |
| `asks` | ref | where conflicts are asked about; `LiveChanges` puts its `<form>` there, so that `save()` from any button stops for them |

`useLeaveGuard(dirty, question?)` in `leaveGuard.ts` is the guard alone, for a state that is not a LiveForm. Without a `question` the
browser's own box asks: hand it one that asks with `useConfirm`, as in [Building a form](../../../patterns/building-a-form.md), "On a page of its own".

## When two change the same field

| Moment | What happens |
|--------|--------------|
| somebody saves a field you have not touched | it takes the new value, its box is tinted for a moment |
| somebody saves a field you are changing | your text stays; under it stands who changed it to what, with "Use theirs" and "Keep mine" |
| you press Save before that is settled | nothing is sent, that line lights up, begins with "Not saved." and its first Button has the focus |
| the field is folded away, or goes from the page | the line stands where `LiveChanges` is, and Save still stops for it: put it over the Buttons |
| what they chose cannot be told in words | "changed this too", without a value: see `show` |
| you put your old text back by hand | the question stays: Save would write it over theirs |
| the other person comes to the same value, or takes theirs back | there is nothing left to settle |
| you write their value by hand and leave the field | the same |
| somebody else changes another field afterwards | the line still names who changed this one |

## Keys

| Key | Does |
|-----|------|
| Tab | goes from field to field, past "was ..." beside a label |
| Shift and Tab | from a changed field to its "was ...", which shows all of its words then; Enter puts that back |
| a finger on "was ..." | puts it back; where the words are cut, or have no room, the first press shows them |
| Ctrl or Cmd and Z | in a text: what was typed, also after "Use theirs" or a press on "was ..." |

## Events

None; `save()` answers whether it saved, `savedAt` changes when it did.

## With livewire

- The read is `useLive`; the save is `connection.call(call, params, patch, { idempotencyKey })`. The same
  patch saved again, after a `NetworkError`, sends the same key, so the server runs it once; over a value that
  somebody else has written meanwhile it is another call.
- A refusal with `fields` lands in `errors`. A field that is not in the form, and any other failure, goes to
  `saveError`.

## Motion

What stood in a field fades in beside its label, where there is room already: nothing moves. The line of a conflict
comes out of its field and goes at once; Save closes a ring around it. A value that came in by itself tints the box of
its field once per push, never on the first load.

## Texts

`ui.formTheirs`, `ui.formTheirsEmpty`, `ui.formTheirsToo`, `ui.formWas`, `ui.formWasEmpty`, `ui.formPutBack`, `ui.formSomebody`, `ui.formTake`, `ui.formKeep`, `ui.barFailed`, `ui.yes`, `ui.no`, `ui.leaveTitle`,
`ui.leaveText`, `ui.leaveDrop`, `ui.leaveSave`, `ui.keepEditing`, `ui.leaveUnsaved`.

## Agent

Each control has its field's `name`, the submit `Button` the call's `data-action`. A conflict is a
`role="group"` with `data-conflict="<name>"`, named by the field's label; it is read out when it comes. The way back of a
changed field is a button with `data-before="<name>"`, called "Put back Street. was Neubaugasse 62".

## Gotchas

- Without `LiveChanges` in the form a conflict shows nowhere, and Save writes over the other value.
- A value is only told as the page shows it. A `MoneyInput` holds cents and a `Combobox` a code: without `show` the
  line says that something changed, and not "200,000" for 2,000.00.
- Touched means "differs from what the server has", not "was typed in": typing it back ends the edit.
- Another record in the same form starts it anew: `item` and `fields` are empty and `loading` is true until it is here,
  and an answer about the one before changes nothing.
- Two who press Save in the same moment, before either push is here: the server keeps the later one, and the field of
  the other person shows it, tinted. A form cannot see that before it sends.
- `fields` is empty until `item` arrives: render the controls behind `loading`.
- Never assign the whole record into `fields`; set fields one by one.
- An error is about the value that was refused: it goes when the field is left with another one, when a push
  changes it, and with the next save. Never while typing, never while a press is on its way.
- The guard lives as long as the form state, also while a tab hides the form or a `KeepAlive` keeps the page.
  Without a router only closing or reloading the page is asked about, by the browser.
  Another query on the same path never asks. iOS Safari may skip the browser's own prompt on closing a tab.
- A page that leaves after it deleted the record calls `reset()` first, or it is asked about edits to
  something that is gone. A sign-out navigates first and ends the session only when that went through.
