---
name: Building a form
tier: pattern
line: Edit and create forms, their errors, and which control for which choice
intent: [validation, field errors, inline edit, edit form, create form, save changes]
uses: [DetailForm, LiveForm, Field, Input, Select, RadioGroup, SegmentedControl, Combobox, TokenField, ValuePicker, Textarea, Checkbox, Switch, Slider, ActionBar, Card, Dialog, Page, PageHeader]
livewire: true
status: ready
---

# Building a form

A form is a stack of `Field`s, one control each, with the actions after them. What is wrong stands in the
Field, never in a browser's bubble and never only at the top of the page.

## Edit an existing record

`useLiveForm({ target: live['customers.item'], params: { id }, call: calls.updateCustomer, pick })` is the
state, `DetailForm` draws it: the Fields in its slot, `errors` at each, and the bar that names what changed.
Save sends only touched fields. What a colleague changes meanwhile comes in by itself, or stands at the field
that both have changed. More than about seven fields: `FormSection`s; what belongs together side by side:
`FormRow`.

## Create a record

A `Dialog` with the same Fields, a local reactive object, and `form`, `busy`, `error` of `useSubmit`
around the call: Enter sends, `errors` go to the Fields, and typed text is not lost without a question. Close on
success. No local insert: the push renders the new row.

```ts
import { reactive, ref } from 'vue'
import { calls } from '@/api/api'
import { prepareCall } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import { useSubmit } from '@/ui/submit'

const open = ref(false)
const fields = reactive({ name: '', email: '', country: '' })
const connection = useLiveConnection()
const { form, busy, error, errors } = useSubmit(async (_, once) => {
  // Pressed again after no answer it is the same customer, not a second one.
  const { body, idempotencyKey } = once({ ...fields, status: 'active' as const }, customer => prepareCall(calls.createCustomer, customer))
  await connection.value.call(calls.createCustomer, {}, body, { idempotencyKey })
  open.value = false
})
```

`NewCustomer.vue` of the `ListPage` recipe is this dialog whole.

### On a page of its own

What a Dialog has no room for is a page: the Fields in `Card`s, all of them in one `<form>`, and the `ActionBar` after the
last Card. The leave guard asks before what was typed is lost, in the page and not in the browser's box, because it gets a question. The new record
takes the place of the form in the history, so that Back leads to the list.

```vue
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { calls } from '@/api/api'
import { prepareCall } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import ActionBar from '@/ui/ActionBar/ActionBar.vue'
import Button from '@/ui/Button/Button.vue'
import Card from '@/ui/Card/Card.vue'
import { useConfirm } from '@/ui/Dialog/confirm'
import Field from '@/ui/Field/Field.vue'
import Input from '@/ui/Input/Input.vue'
import Page from '@/ui/Page/Page.vue'
import PageHeader from '@/ui/PageHeader/PageHeader.vue'
import Select from '@/ui/Select/Select.vue'
import Textarea from '@/ui/Textarea/Textarea.vue'
import { useLeaveGuard } from '@/ui/blocks/LiveForm/leaveGuard'
import { countryOptions } from '@/ui/format'
import { useSubmit } from '@/ui/submit'

const { t, locale } = useI18n()
const router = useRouter()
const connection = useLiveConnection()
const confirm = useConfirm()

const fields = reactive({ name: '', email: '', country: 'DE', note: '' })
const blank = JSON.stringify(fields)
const made = ref(false)
const dirty = computed(() => !made.value && JSON.stringify(fields) !== blank)
useLeaveGuard(dirty, computed(() => () => confirm({
  title: t('ui.leaveTitle'), action: t('ui.leaveDrop'), cancel: t('ui.keepEditing'), danger: true,
})))

const { form, busy, error, errors } = useSubmit(async (_, once) => {
  const { body, idempotencyKey } = once({ ...fields, status: 'active' as const }, customer => prepareCall(calls.createCustomer, customer))
  const { id } = await connection.value.call(calls.createCustomer, {}, body, { idempotencyKey })
  made.value = true
  await router.replace({ name: 'customers.detail', params: { id } })
})
</script>

<template>
  <Page data-page="customers.new">
    <PageHeader title="New customer" :back="{ name: 'customers.list' }" back-label="Customers" />
    <form class="form" v-bind="form">
      <Card title="Contact" as="section">
        <div class="fields">
          <Field label="Name" :error="errors['name']" required><Input v-model="fields.name" name="name" /></Field>
          <Field label="Email" :error="errors['email']" required><Input v-model="fields.email" type="email" name="email" /></Field>
          <Field label="Country" :error="errors['country']" required><Select v-model="fields.country" name="country" :options="countryOptions(['AT', 'CH', 'DE'], locale)" /></Field>
        </div>
      </Card>
      <Card title="For the team" as="section">
        <Field label="Note" :error="errors['note']"><Textarea v-model="fields.note" name="note" :rows="3" /></Field>
      </Card>
      <ActionBar :state="busy ? 'saving' : error ? 'error' : dirty ? 'dirty' : 'clean'">
        <template v-if="error" #lead>{{ error }}</template>
        <Button :to="{ name: 'customers.list' }">Cancel</Button>
        <Button type="submit" variant="primary" data-action="createCustomer" :loading="busy">Create customer</Button>
      </ActionBar>
    </form>
  </Page>
</template>

<style scoped>
/* No grid: the bar sticks only as far as the box it stands in reaches, and in a grid that is its own row. */
.form { display: flex; flex-direction: column; gap: var(--ui-grid-gap); max-width: 44rem; }
.fields { display: grid; gap: var(--ui-space-4); }
</style>
```

## When something is wrong

| Moment | What happens | Who does it |
|--------|--------------|-------------|
| a field is left with a wrong value | it says so | `Field` |
| the form is sent | every wrong field says so, the first one has the focus | `Field`, `useSubmit`, `useLiveForm` |
| several are wrong, some out of sight | their names stand beside Save and lead there | `DetailForm` |
| the server refuses | the same, by the `name` of the control | `useSubmit`, `useLiveForm` |
| it did not arrive | a sentence beside the button, what was typed stays | the same, `errorText` |

## Rules

- Every control has a `name` equal to the API field; errors, conflicts and the agent find it by that.
- Native checks first (`required`, `type="email"`, `minlength`); the server's second.
- One primary action per form; `danger` only for destructive ones, behind a confirm `Dialog`.
- The `ActionBar` comes after the fields in DOM order, or it does not stick.
- Never disable the submit button while something is missing, nor the fields while it saves: they go grey for a moment, lose
  the focus, and a refusal stands beside the button, too. The call takes what the fields hold before its first `await`; what is
  typed after that is the next change. A Dialog or a Sheet, which goes with the answer, keeps its fields out of reach by itself.
- A form that makes something new sends the same call again after no answer (`once` of `useSubmit`), or "try again" makes
  two of it.

## Which control for a choice

| The user chooses | Control |
|------------------|---------|
| one of 2 to 5, a word or two each | `SegmentedControl` with `block` in a `Field group` |
| one of up to about 5 that need a line, a price or a picture | `RadioGroup` in a `Field group`, with a default selected; compared with each other: `layout="cards"` |
| one of about 6 to 15, known in advance, or with long labels | `Select` |
| one of more, or a record from the server | `Combobox` |
| a value of a record that is changed where it is read, at once and without a form | `ValuePicker` |
| a number whose feel counts more than the figure, or a range from and to | `Slider`; an exact figure is a `NumberField`, money a `MoneyInput` |
| a free value, with suggestions | `Input` with `list` and a native `<datalist>` |
| several values that all have room, up to about 7 | `CheckboxGroup` (of `Checkbox`) in a `Field group` |
| several of more, from the server, or new words | `TokenField` |
| what a list shows | `FacetFilter` |
| on or off, saved with the form | `Checkbox` |
| on or off, applied at once | `Switch` (NN/g, toggle switch guidelines) |

The counts are rules of thumb: how well the user knows the options matters more than their number.
On a phone the native picker of a `Select` serves a short list better than a list in the page. A
`<datalist>` holds text only: it cannot tie a label to an id, nor show loading or a failure, so a
record is never chosen with one.
