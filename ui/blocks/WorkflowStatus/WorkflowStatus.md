---
name: WorkflowStatus
tier: block
group: Records
line: Where a record stands on its way, and the transitions that may follow
intent: [workflow, state machine, order status, lifecycle, transitions, approve, status change, business object state]
uses: [Button, Dialog, due, Field, Icon, now, steady, Steps, submit, Textarea, undo]
livewire: true
status: ready
laws: [goal-gradient-effect, postels-law, von-restorff-effect]
---

# WorkflowStatus

The way of an order, an invoice, a contract: its states as [Steps](../../Steps/Steps.md) with the date and the person
under each, and what may happen next as Buttons that call livewire (D33). A transition can ask first, ask
why, and be taken back. When nobody here can do the next step, it says who does or what is missing; when the
record was sent back, it says by whom and why.

## When to use it

- A record whose state goes one way by rules: draft, open, paid, shipped.
- `compact` in the row of a table: the bar and the current state.

## Use something else when

- One usual act by the status, and nobody asks how far along the record is (a customer: "New order", "Take off hold"): the primary action in
  [PageHeader](../../PageHeader/PageHeader.md), as [DetailPage](../../../pages/DetailPage/DetailPage.md) has it. With this block on the page its Buttons are the next step, and the head has none.
- A status that changes freely (active, on hold): [Badge](../../Badge/Badge.md) with a [Menu](../../Menu/Menu.md).
- Steps a person fills in: [Stepper](../Stepper/Stepper.md).
- Everything that happened to the record: [Activity](../Activity/Activity.md).
- Several people have to agree: [ApprovalRoute](../ApprovalRoute/ApprovalRoute.md).
- Many records by their state: [Board](../Board/Board.md).
- A background job: [JobProgress](../JobProgress/JobProgress.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `workflow.ts` | always | the types, and how states become steps |
| `WorkflowStatus.vue`, `WorkflowAsk.vue` | to change it | the block, the question before a transition |
| the card of `undo` | with a transition that can be taken back | the root of the application needs `provideUndo()` |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `WorkflowStatus.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `states` | `readonly WorkflowState[]` | required | in their order: `{ key, label, tone?, exit? }`, tone `neutral \| accent \| info \| success \| warning \| danger`: that of its Badge in the list, `info` for in work; `accent` is the same as none |
| `current` | `string` | required | the record's state, from its live item |
| `transitions` | `readonly WorkflowTransition[]` | required | what may happen now (below) |
| `history` | `readonly WorkflowEntry[]` | none | `{ state, at, by?, text? }`, oldest first, the first state included |
| `label` | `string` | `ui.statusOf` | what it is the status of: "Status of SO-10418" |
| `compact` | `boolean` | `false` | only where it stands, nothing to press |

`exit` marks a way out (cancelled, rejected). It is no step after "Shipped": it stands on the track only once it
was taken, and the track ends with it. A state that is not in the list is shown the same way, under its key.

| `WorkflowTransition` | What |
|----------------------|------|
| `to`, `label` | the state it leads to; the act on the Button: "Mark as paid" |
| `call`, `params`, `body` | the livewire call. `body` may be a function: it gets what was written into `reason` |
| `confirm` | asks first, and says what follows from it |
| `title`, `keep` | the question of that dialog (else the label with a question mark), and its harmless answer: "Keep the order" |
| `reason` | `{ label, required? }`: asks why, in the dialog |
| `danger` | it ends the way or cannot be taken back: a quiet red Button at the far end, a red one in the dialog. It always asks, also without `confirm`, unless it has an `undo` and the application a history (`provideUndo()`) |
| `undo`, `done` | takes it back, with what the `call` answered: `({ undo }) => connection.value.call(calls.undo, {}, { undo })` where the server answers a token ([undo](../../undo.md)); "SO-10418 is paid", what the offer to undo says |
| `who` | without a `call`: who does it. The Button is there, disabled, with "Waiting for Accounting" beside it |
| `why` | why it is not possible now, in a sentence beside the disabled Button |

The first transition that is neither `danger` nor blocked is the primary Button.

## Events

| Event | Payload | When |
|-------|---------|------|
| `transitioned` | `state` | the call went through; the push of the live item moves `current` |

## Slots

None.

## With livewire

The page computes `transitions` from the record and its permissions; the block runs `connection.call(call, params,
body)` on the provided pair. It keeps no state of its own: `current` moves when the live item pushes, and the
pressed Button stays busy until then. After three seconds without a push the other Buttons are free again; the accepted one stays
closed and says that the new status is on its way, so nothing is sent twice.

```vue
<WorkflowStatus :key="order.id" :label="`Status of ${order.number}`" :states="states" :current="order.status" :transitions="allowed" :history="order.history" />
```

```ts
const allowed = computed((): WorkflowTransition[] => order.value.status === 'open'
  ? [
      mayBook.value
        ? { to: 'paid', label: 'Mark as paid', call: calls.payOrder, params: { id }, confirm: `${money(order.value.total)} is recorded as received today.` }
        : { to: 'paid', label: 'Mark as paid', who: 'Accounting' },
      { to: 'cancelled', label: 'Cancel order', call: calls.cancelOrder, params: { id }, danger: true, keep: 'Keep the order',
        confirm: 'The customer gets an email.', reason: { label: 'Why is it being cancelled?', required: true }, body: (reason?: string) => ({ reason }) },
    ]
  : [])
```

## Motion

The segment of the new state fills from its start (Steps). Nothing moves on the first paint, and nothing for a push that does not
change the state.

## Texts

`ui.statusOf`, `ui.statusAccepted`, `ui.sinceWhen`, `ui.goBack`, `ui.routeWaits`, `ui.routeBack`, `ui.sentBack`, and those of Steps and Dialog.

## Agent

Every Button carries `data-transition="<to>"`. One that calls at once carries `data-action="<call name>"`; one that asks
first does not, the Button in its dialog does. One call per transition (`payOrder`, `cancelOrder`) keeps
`data-action` unambiguous. The root carries the `key` of the current state as `data-current`, in all of its forms; the full track
has `aria-current="step"` on it, the line on a phone and the one in a table say it in their name.

## Accessibility

After a transition, and after it was taken back, the focus goes to the state the record has now, not to the next Button, and a
polite status says it. In a question the first focus is on the harmless answer or in the field.

## Gotchas

- For half a second after the state changed, the Buttons that came are deaf ([steady](../../steady.md)): the second half
  of a double click never books an order as paid. What books something asks first all the same.
- `confirm` or `undo`, not both: what can be taken back needs no question.
- A state before the current one that is not in the `history` counts as skipped; without a history all of them count as done.
- Sent back to an earlier state: put why into the `text` of that entry and who into `by`. It stands under the track as "Sent back by
  Ruth Zellmer:" with her words; a `text` on any other state stands there with the name alone.
- A push while the question is open changes the question with it: its words are those of the transition as it is now, a press in the
  half second after that does nothing, and when the transition is gone or blocked the question closes.
- In a pane where one record takes the place of another, give it `:key="order.id"`. Without it an open question closes as soon as its transition has
  other `params`: nothing written for one record is sent for the next. So the `params` name the record, and only that.
- What can be taken back is offered only while the record stands where the transition brought it (`over` of [undo](../../undo.md)). While it is being
  taken back, an open question closes and the Buttons wait.
- The block does not check whether a transition is allowed, the server does. Its refusal stands under the Buttons or in the dialog.
