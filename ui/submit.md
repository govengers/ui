---
name: submit
tier: primitive
group: Modules
line: One call behind a form or a button, sent once, with every failure as a sentence where it belongs
intent: [submit form, form errors, validation, error message, loading button, double submit, server error, field errors, retry, failure text]
uses: [changed, focus, Field]
livewire: false
status: ready
laws: [postels-law, doherty-threshold, teslers-law]
---

# submit

What happens between pressing Save and knowing how it went. `useSubmit(send)` runs one call at a time,
says that it runs, and turns what went wrong into a sentence: at the refused field, else beside the
button. The browser checks the fields, the words are ours. A single file, `ui/submit.ts`; its texts are
the `ui.error...` and `ui.field...` messages.

## When to use it

- Every form with a button that sends it, in a page, a dialog or a panel.
- A single button whose call can fail: send, renew, retry.
- `errorText` alone wherever a failure is shown: a toast, a table that did not load.

## Use something else when

- Settings that save while they are changed: [SettingsPage](../pages/SettingsPage/SettingsPage.md).
- A block that comes wired with its form: [LoginForm](blocks/LoginForm/LoginForm.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `submit.ts` | to use it: skim; to change it: read | the behaviour, the phrases of the servers |
| `ui/messages.ts`, `error...`, `field...` | to change a sentence | English and German |

Do not load:

| Skip | Why |
|------|-----|
| `submit.demo.vue`, `submit.test.ts` | demo and tests are not copied and not needed to use it |

## useSubmit

`useSubmit(send)`: `send(signal, once)` does the whole job and rejects when it failed. What follows from success
(closing, going on) stands at its end. `signal` aborts when the component goes, and on `clear()`.

| Field | What |
|-------|------|
| `form` | for the `<form>`: `v-bind="form"` |
| `submit()` | the same for a button without a form: `@click="submit"`; true when it went through, false when `clear()` let go of it |
| `busy` | it runs: `loading` of the Button, `busy` of the Dialog |
| `done` | true for 1.5 s after it went through: `done` of the Button, a tick in its place |
| `error` | the sentence for beside the button, or empty |
| `errors` | the sentences for the fields, by `name`: `error` of the Field |
| `clear()` | starts anew, for a dialog that opens again: forgets them, and lets go of a call that still runs. Pass the signal on to stop it for good |

```vue
<script setup lang="ts">
const { form, busy, done, error, errors } = useSubmit(async () => {
  await createSupplier(supplier)
  open.value = false
})
</script>
<template>
  <form v-bind="form">
    <Field label="Name" :error="errors.name" required><Input v-model="supplier.name" name="name" /></Field>
    <Button type="submit" variant="primary" data-action="createSupplier" :loading="busy" :done="done">Create supplier</Button>
    <p v-if="error" role="alert">{{ error }}</p>
  </form>
</template>
```

### A call that makes something new

No answer does not mean that nothing happened: the order may be there, and "try again" would make a second one.
`once(content, make)` prepares the call one time; the same content sent again after no answer gets the same
`Idempotency-Key` and id, and the server answers with the first. That holds while the first one still runs there
(`in_progress`), and when something else was sent and refused in between. After its own refusal, a change, a success or
`clear()` it is another call: changed and changed back it is the first one again, so begin a new entry with `clear()`. A change of something that exists needs none of it.
`prepareCall` is from `@/api/runtime`, `calls` from `@/api/api`, `connection` is `useLiveConnection()` from `@/api/vue`; `supplier` and its call are yours.

```ts
const { form, busy, error } = useSubmit(async (signal, once) => {
  const { body, idempotencyKey } = once({ ...supplier }, (one) => prepareCall(calls.createSupplier, one))
  await connection.value.call(calls.createSupplier, {}, body, { idempotencyKey })
  open.value = false
})
```

## The sentences

| Function | What |
|----------|------|
| `errorText(failure, t)` | any failure: offline, no answer, session over, not allowed, gone, changed by somebody else, too many tries, too large, refused, broken. A sentence the server wrote for people is quoted, a code, an exception by its name or a stack trace never |
| `fieldText(raw, t)` | what a server says about a field ("must not be empty") |
| `validityText(control, t)` | what the browser found wrong with a control; a `pattern` explains itself in its `title` |

`isTemporary(failure)` says whether trying again can help: not for a refusal, but while the first try still runs
(`in_progress`).

They read `status`, `code`, `message` and `fields` of the failure, as livewire's `ApiError` has them.

## When a field is wrong

- Before sending: every wrong field says so and the first one has the focus, in a closed `details` or
  [Disclosure](Disclosure/Disclosure.md) once that has opened. Nothing is sent.
- On leaving a field that holds something wrong, or was emptied. A field somebody only passed through
  stays quiet until the form is sent. It goes while typing, as soon as the field is right, and in a
  [Field](Field/Field.md) also with what is chosen from a list. A Field says the same at the same moment on its own.
- What is found on sending reaches a Field only through `errors`: without `:error="errors.name"` a required one stays
  silent, and nobody sees why nothing happens.
- Refused by the server: the field says it until it holds something else.
- Refused for a value that somebody has put right while the call ran: beside the button, for the field does not hold it any more.
- Refused for something that is not on the screen, or not any more: beside the button. A field in a part that is not
  shown is named there: "VAT number: Fill this in." So is every other one like it; the focus goes to the first that can
  be seen.
- Refused while somebody types on elsewhere: the field says it, the focus stays with them, and the sentence stands
  beside the button too. In the refused field itself once is enough.
- Refused with a code for programs (`invalid`) or without words: "This was not accepted. Check it and try again."
- A sentence that goes never moves the button from under a press: it waits until the click has landed.

## Gotchas

- A field without a `name` is not checked and cannot say what is wrong with it.
- A field may be disabled or read-only while the call runs: what is refused then still stands at it.
- The button is not disabled while a field is wrong: pressing it is how a person finds out what is missing.
- `loading` on the Button keeps its focus; a second press does nothing.
- A form that stays open for the next entry gets a new `:key` after each: the browser then sees fresh
  fields, and the focus is in the first one.
- An aborted call (`AbortError`) is no failure and says nothing.
- What the call changes on the page counts as the person's own change ([changed](changed.md)).
