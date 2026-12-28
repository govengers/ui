---
name: Stepper
tier: block
group: Input
line: A form in several steps: errors in their step, nothing lost going back, a review
intent: [wizard, multi-step form, onboarding flow, checkout steps, stepper, steps, save then watch, review before sending]
uses: [ActionBar, Button, DescriptionList, Dialog, Field, Icon, LiveForm, steady, Steps, submit]
livewire: false
status: ready
laws: [chunking, goal-gradient-effect, zeigarnik-effect, postels-law]
---

# Stepper

A form in parts: where one is ([Steps](../../Steps/Steps.md)), the fields of one step, and a bar with Back, Skip and
Continue. The page owns the step and the values; the frame checks a step before it is left, runs what the step has
to run, and opens the step a refused field stands in. A step with `review` shows what was filled in and what was
skipped, with a way back to each part. Seven or more steps stand at the side of the fields where the page is wide
enough. Leaving in the middle asks first.

## When to use it

- A task with a fixed order where a later part needs the earlier one: a first set-up, an import, an application.
- A long form that people do not finish in one go, or that ends in something that cannot be taken back.

## Use something else when

- Everything fits on one screen: [DetailForm](../DetailForm/DetailForm.md). Steps cost a press each.
- Views in any order: [Tabs](../../Tabs/Tabs.md).
- Points in any order that have to be settled: [Checklist](../Checklist/Checklist.md).
- The state a record has reached: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- The progress of a running task: [JobProgress](../JobProgress/JobProgress.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `stepper.ts` | always | the type of a step |
| `Stepper.vue`, `elsewhere.ts`, `StepReview.vue`, `LeaveSteps.vue` | to change it | the frame, what is wrong in another step, the review, the question before leaving |
| `../LiveForm/leaveGuard.ts` | copy it along | asks before the router leaves; without a router it does nothing |
| `ui/submit.md` | for `check` and `run` | how a refusal is written: `fields` by name |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Stepper.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `steps` | `readonly StepItem[]` | required | in their order (below) |
| `modelValue` | `string` | required | the key of the step one is on, `v-model` |
| `label` | `string` | `ui.stepsOf` | what the steps lead to: "New supplier" |
| `drafts` | `boolean \| 'steps'` | `false` | the page keeps what is typed (below): `true` as it is typed, leaving asks nothing; `'steps'` when a step is left, leaving asks for what was typed since |

| `StepItem` | What |
|------------|------|
| `key`, `title` | the title in one or two words |
| `text` | a sentence over the fields, where the title does not say why it is asked; for an optional one, what is missing without it |
| `optional` | Skip stands beside Continue, also when one comes back to it |
| `skipped` | it was passed over in the draft that is opened again |
| `continueLabel`, `action` | the Button that leaves it, when more happens than going on: "Start export", and its `data-action`. Then only this Button leads on, not the list of steps |
| `check` | what only the page knows: `{ [name]: sentence }`, or nothing when all is well |
| `run` | saves or asks the server before the step is left; rejects when it was refused, with `fields` where a field is to blame |
| `locked` | what it did has happened: no way back to it |
| `summary` | `{ label, value? }[]`: what was filled in, in words |
| `review` | shows the `summary` of the steps before it, each with "Change" |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `key` | Continue, Back, Skip, "Change", a press in the list, a field that was refused in another step |
| `finish` | none | the last step was left, after its `run` |
| `skip` | `key` | an optional step was passed over: empty its values, or half an answer is sent |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `default` | `{ step, index, errors }` | the fields of one step, drawn once for each step that was reached; `errors` by the fields' `name` |
| `lead` | - | at the start of the bar: "Save as a draft" |

```vue
<Stepper v-model="step" label="New supplier" :steps="steps" @finish="router.push(list)">
  <template #default="{ step, errors }">
    <Field v-if="step.key === 'company'" label="Name" required :error="errors.name"><Input v-model="supplier.name" name="name" /></Field>
    <Field v-else-if="step.key === 'tax'" label="VAT number" required :error="errors.vat"><Input v-model="supplier.vat" name="vat" /></Field>
  </template>
</Stepper>
```

**In a dialog** it goes into the body, with its own form and buttons. Its template ref has `busy`, true while the `run` of a step is
on its way: hand it to the [Dialog](../../Dialog/Dialog.md), which must not close meanwhile.

```ts
const steps = computed((): StepItem[] => [
  { key: 'company', title: 'Company', summary: [{ label: 'Name', value: supplier.name }] },
  { key: 'tax', title: 'Tax', summary: [{ label: 'VAT number', value: supplier.vat }] },
  { key: 'review', title: 'Review', review: true, continueLabel: 'Create supplier', action: 'createSupplier',
    run: () => connection.value.call(calls.createSupplier, {}, supplier) },
])
```

**Save, then watch** (D33): the step that starts a job has `run: async () => { jobId.value = (await call(calls.startJob, ...)).id }`,
the next one shows a [JobProgress](../JobProgress/JobProgress.md) on it, and once `jobId` is set the steps before are `locked`. Its own
Button must not promise what is not there yet: "Download when ready" with a `run` that waits for the job's `done`, "Download file"
once it is there. A job that was cancelled leads back: clear `jobId`, so the steps open again, and set the step.

**A draft**: the page saves the values and the step and hands both in again: in the browser as they are typed (`drafts`, below), or on
the server in each `run` (`drafts="steps"`: what was typed in a step since its own Continue is not saved yet, also while that is on its way, and leaving asks). The steps before that step then count as done, except those with `skipped`; their fields are checked before the last step runs.

```ts
const draft = JSON.parse(localStorage.getItem('supplier') ?? '{}') as { step?: string; supplier?: Supplier }
const step = ref(draft.step ?? 'company')
const supplier = reactive(draft.supplier ?? { name: '', vat: '' })
watch([step, supplier], () => localStorage.setItem('supplier', JSON.stringify({ step: step.value, supplier })))
```

## Motion

The next step comes from the side it lies on (`ui-turn`, D121), the segment of the bar fills. Nothing moves on the first paint or
when a list of steps grows.

## Texts

`ui.stepsOf`, `ui.back`, `ui.continue`, `ui.finish`, `ui.skip`, `ui.backTo`, `ui.change`, `ui.fillIn`, `ui.skipped`, `ui.optional`,
`ui.errorInput`, `ui.leaveSteps`, `ui.leaveStepsText`, `ui.keepEditing`, `ui.leave`, and those of Steps and of the Field.

## Agent

Continue is `data-action="continue"`, or the step's `action`; the current step has `aria-current="step"`, its fields stand in a
`fieldset` with its title as the name and `data-step` with its key. Continue is never disabled: a press on a step that is
not right ends at the field, for an agent as for a person.

## Accessibility

A new step takes the focus as a group, so a screen reader hears its name and Tab reaches its first field; whoever came by keys sees the ring
around that name in the list of steps; a step that was opened
because of a refused field gives the focus to that field. Enter in a field continues.

## Gotchas

- Every step that was reached stays in the page, hidden and disabled: what was typed is kept, also in a field bound to
  nothing, and does not take part in checking. A field needs a `name`, the one the server uses, or a refusal
  cannot find its step.
- A press on an earlier step, "Change" or a refused field remembers where one came from: Continue then reads "Back to Review". While
  another step is wrong, too, it reads "Continue" and leads there first.
- Before the last step runs, or a later one is opened, every step before it is checked again: a field that was emptied on the way
  back opens its step instead of being left out. A `check` is asked then, too, so it answers at once and changes nothing.
- For half a second after a step came in its Buttons are deaf ([steady](../../steady.md)); a double click does not pass a step.
- The steps go to the side when their names do not fit over the form and the element around it has 60rem or more: give it the page,
  not a narrow column.
- `run` is called each time its step is left: make it an update once it has created something.
- Do not nest another `<form>`: the frame is one. On a phone the bar takes the full width.
