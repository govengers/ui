---
name: DecisionCard
tier: block
group: Records
line: A question one person answers: values, until when, what follows, the answer
intent: [approve, decline, decision, approval request, yes or no, confirm a request, sign off, ask for permission, reason for refusal]
uses: [Avatar, Button, due, Field, format, Icon, now, RadioGroup, steady, submit, Textarea]
livewire: false
status: ready
laws: [hicks-law, von-restorff-effect, peak-end-rule]
---

# DecisionCard

One thing one person has to decide. The question comes first, then the exact values, and under each
answer what follows from it. Decline can ask why. The answer then stands where the Buttons were, with
who gave it and when, and the values stay above it.

## When to use it

- Somebody asks for a yes: an order, a payment, a deletion, days off, a release.
- A question with two to five answers that each lead somewhere else: `choices`.
- What an agent wants to do: AgentApproval of [AgentDock](../AgentDock/AgentDock.md) is this card.
- Many requests of one kind: a list, and this card in its detail pane with `bare`.

## Use something else when

- Several people have to agree, in an order: [ApprovalRoute](../ApprovalRoute/ApprovalRoute.md), with this card for the one whose turn it is.
- The person pressed something themselves and has to confirm it: a question in a [Dialog](../../Dialog/Dialog.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `decision.ts` | always | the types |
| `DecisionCard.vue`, `DecisionAbout.vue`, `DecisionChosen.vue`, `DecisionCard.css` | to change it | the card, what it is about, the answers once one is given, its look |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `DecisionCard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | the question, or the act as an order: "Order the battery by express?" |
| `text` | `string` | - | why it is asked, in a sentence or two |
| `values` | `readonly DecisionValue[]` | - | `{ label, value, was?, lead? }`: exactly what will be done; `was` is struck out before it, `lead` is the one it is about, in large |
| `by` | `string \| { name, src? }` | - | who asks |
| `askedAt` | `string` | - | ISO time |
| `due` | `string` | - | until when: a date or an ISO time |
| `approveLabel`, `declineLabel` | `string` | "Approve", "Decline" | name the act and its object: "Approve 1,842.60 EUR". An amount in it comes from the same field as the one in `values` |
| `approvedAs`, `declinedAs` | `string` | "Approved", "Declined" | what the answer was, in the words of its Button: "Ordered by express". Give both where No is an act as well: "Ordered without express" |
| `ifApproved`, `ifDeclined` | `string` | - | what follows from each answer, in a sentence: under its Button, and under the answer once it was given |
| `choices` | `readonly DecisionChoice[]` | - | `{ key, label, description? }`: several answers instead of a yes; Decline stands beside Send only with a `declineLabel` |
| `danger` | `boolean` | `false` | it cannot be undone: the Button is red, and unless there is a `takeBack` it asks once more, with Back where the red Button was. When `values` or the label change in between, it asks from the start |
| `reason` | `'none' \| 'optional' \| 'required'` | `'optional'` | whether Decline asks why |
| `reasonLabel` | `string` | "Why not?" | the question it asks then |
| `v-model:why` | `string` | - | what is written under `reasonLabel` so far. Bind it where the card can go away meanwhile, a side pane or a list that loads anew: the page keeps it by the question. Empty again once it was sent |
| `reasons` | `readonly string[]` | - | answers to it that are often given; a press writes one into the field, on a line of its own under what stands there, and a second press takes that line out again |
| `decide` | `(decision: Decision) => Promise<unknown>` | - | sends `{ approved, reason?, choice? }`; rejects when it was not taken. Without it the reader cannot decide |
| `action` | `string` | - | `data-action` of the Buttons that send: the name of the call |
| `declineAction` | `string` | `action` | the same of the Button that refuses, where that is another call |
| `waitsFor` | `string` | - | who can decide, when the reader cannot |
| `status` | `'open' \| 'approved' \| 'declined' \| 'expired' \| 'withdrawn'` | `'open'` | |
| `answer` | `{ by?, at?, reason?, choice? }` | - | the answer as it stands; without it the card shows the one it sent, also once `status` says so |
| `error` | `string` | - | why what was approved did not work |
| `takeBack` | `() => Promise<unknown>` | - | takes the answer back; leave it out once that is not possible any more |
| `takeBackAction` | `string` | - | `data-action` of its Button: the name of that call |
| `bare` | `boolean` | `false` | no frame of its own: in a pane, a Dialog or a Card |
| `stays` | `boolean` | `false` | with `bare` in a pane of [Panes](../../Panes/Panes.md) that scrolls: the answers stay at its lower edge, like a PaneFoot |

```vue
<DecisionCard
  :key="order.id" title="Order the battery for forklift 3 by express?"
  :by="{ name: order.askedBy.name }" :asked-at="order.askedAt" :due="order.due"
  :values="[{ label: 'Amount', value: money(order.total), lead: true }, { label: 'Supplier', value: order.supplier }]"
  :approve-label="`Order for ${money(order.total)}`" if-approved="It leaves tonight and cannot be returned."
  :status="order.status" :answer="order.answer"
  :decide="({ approved, reason }) => connection.call(calls.decideRequest, { id: order.id }, { approved, reason, version: order.version })" action="decideRequest"
/>
```

## Events

None: `decide` and `takeBack` are functions, so that the card knows whether the answer was taken.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `default` | - | in place of the values: a table, a list to tick, a comparison |
| `extra` | - | after the answers, away from them: ask about it, open the record |

## Functions

`approve()` and `decline()` press the Buttons, for a page where one decision follows the other and that has keys for them. Where a
press does nothing (busy, answered, an amount that has just changed) the keys do nothing either.

## Motion

The field for the reason and the line with the answer fade in where the Buttons were (`--ui-duration`), and the card gives
up its ground. Its frame closes around what it says now, and the height it had stays free under it, so nothing there moves, until the person
scrolls on. Nothing moves on the first paint.

## Texts

`ui.approve`, `ui.decline`, `ui.sendAnswer`, `ui.whyNot`, `ui.back`, `ui.asks`, `ui.asksWhen`, `ui.answerDue`, `ui.answerWasDue`,
`ui.approved`, `ui.approvedBy`, `ui.declined`, `ui.declinedBy`, `ui.withdrawn`, `ui.withdrawnBy`, `ui.decisionExpired`,
`ui.takeBack`, `ui.answered`, `ui.answeredBy`, `ui.routeWaits`, `ui.fieldMissing`, `ui.fieldChoose`, `ui.choiceGone`, `ui.cannotUndo`, `ui.changeFrom`, `ui.changeTo`, `ui.details`.

## Agent

A `group` with the question as its name. `action` stands on the Button that sends: Approve, or with `danger` the second one, and the one that sends a refusal, which is
Decline itself with `reason="none"`. `takeBackAction` stands on Take back. A Button that only opens the next step has none.

## Accessibility

What follows is the description of its Button. Decline moves the focus into the field, Back returns it, and
once answered it goes to the line that says so, but only when the card held it. A polite status says the
answer. The card takes no focus when it appears.

## Gotchas

- `decide` shows its answer as soon as it resolves. Where a push decides, let it resolve with the push (AgentApproval does).
- Refused by the server (`throw`), the reason stays in the field and the sentence stands over the Buttons. Errors by
  field: the reason is the field `reason`.
- It has no key of its own that approves, nothing counts down, and nothing is approved from now on: each decision is one press, two for what cannot be undone.
- For half a second after Decline opened its field, or after one of the `values` changed, no press and no Ctrl or Cmd with Enter counts ([steady](../../steady.md)).
- An amount can change while somebody reads it. Send the version of the record along and let the server refuse an old one: the
  sentence stands over the Buttons, the push brings the new `values`.
- A card that was answered before it was shown folds its values away; one answered while it is on the screen
  keeps them, its height and who asked, and says what follows from the answer. Where a refusal is another act ("Order without express"),
  name it with `declinedAs` and hand over its `values` once it was given, or the card goes on showing what was not ordered.
- In a pane where one decision takes the place of another, give it `:key="decision.id"`. Without it another `title` empties the
  field for the reason and the choice, and an answer still on its way does not mark the next one.
- On paper it has no Buttons.
- Expired or withdrawn: say it with `status`, never by taking the card away under the reader.
