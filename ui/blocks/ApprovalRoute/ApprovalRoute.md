---
name: ApprovalRoute
tier: block
group: Records
line: Who has to agree, in which order, whose turn it is and since when
intent: [approval chain, approval workflow, sign-off, approvers, four-eyes principle, release, who has to approve, waiting for, handed over]
uses: [Avatar, due, format, HoverCard, Icon, now, tempo]
livewire: false
status: ready
laws: [goal-gradient-effect, serial-position-effect]
---

# ApprovalRoute

The people of an approval in their steps: what each decided and said, whose turn it is, since when and
until when. All of a step have to agree, or one of them is enough. Sent back, it is with the one who
asked. `compact` is one row of faces for the cell of a table; a press on it opens the whole route beside it.

## When to use it

- An invoice, a contract, an order or a document that several people have to agree to.
- "Where is my contract?": the list of open approvals, with `compact` in a column.

## Use something else when

- One person decides, here and now: [DecisionCard](../DecisionCard/DecisionCard.md).
- The states of a thing, not people: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- Everything that happened, not only the decisions: [Activity](../Activity/Activity.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `route.ts` | always | the types, and the rules of a route |
| `ApprovalRoute.vue`, `RouteFace.vue`, `RouteWhen.vue` | to change it | the route, the face with its sign, since when and until when |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ApprovalRoute.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `steps` | `readonly RouteStep[]` | required | in their order: `{ people, need?, title? }` |
| `askedBy` | `{ name, src? }` | - | who asked: the first line, and who has it once it was sent back; with `compact` their face stands first then |
| `askedAt` | `string` | - | ISO time |
| `due` | `string` | - | until when: a date (`2027-01-15`) or an ISO time. It stands until the route is finished, also while it was sent back |
| `withdrawnAt` | `string` | - | ISO time: the question was taken back before all had answered. The answers stay, nobody has it any more, nothing is due, and a line says when |
| `compact` | `boolean` | `false` | one row of faces, a button: resting on it shows the whole route on a [HoverCard](../../HoverCard/HoverCard.md), a press keeps it open |

`RouteStep`: `people` is `{ name, src?, answer?, at?, comment?, handedFrom?, remindedAt? }[]`, with `answer` `'approved'` or
`'sentBack'` and nothing while there is none; `handedFrom` is `{ name, reason?, at? }`. `need` is `'all'` (default) or
`'one'`. `title` says what a step is about.

Where it stands is worked out, never handed over: it is the first step that has not agreed. `route.ts` has the
same rules for the page: `standingOf(steps, askedAt)` (`{ states, at, since }`), `waitingFor(steps, askedBy)` (the people
who have it now), `heldSince(person, since)` (since when one of them has it, who may have taken over later), `isDone(step)`,
`namesOf(people, locale)`.

```vue
<ApprovalRoute :steps="route.steps" :asked-by="route.askedBy" :asked-at="route.at" :due="route.due">
  <template #actions="{ person }">
    <Button size="sm" data-action="remindApprover" @click="remind(person)">Remind</Button>
  </template>
</ApprovalRoute>
```

## Events

None: the decision itself is a [DecisionCard](../DecisionCard/DecisionCard.md) beside it.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `actions` | `{ person, step, index }` | beside each person whose turn it is: remind, hand over. With `compact` it stands on the card |

## Motion

When a step agrees, its sign grows in, the way to the next step fills in `--ui-duration-slow` and the ring
appears around the next face. What it took is said no longer: that line fades where it stood, and the people below it come up in
`--ui-duration`. Nothing moves on the first paint.

## Texts

`ui.approved`, `ui.sentBack`, `ui.due`, `ui.stepOf`, `ui.route` and the `ui.route...` sentences.

## Agent

An ordered list; the step whose turn it is has `aria-current="step"`. The compact form is one button whose name is
the sentence: "Step 2 of 3. Waiting for Henrik Falk, due 2 days ago", or "Step 2 of 3. Sent back by Aylin Demir. Waiting for Jonas Eide";
pressed, a `dialog` with the list. When the route moves on, a polite status says
the new sentence.

## Gotchas

- Sent back to somebody who is on the route: take their `answer` away and keep the `sentBack` one. The route then
  waits for them, and the reason stands where it was given.
- Sent back to one of several who could each approve: hand over that step with this person alone, or any of them can take it.
- Hand every answer its `at`. Without one it is not known since when the next person has it, and nothing is said about it.
- In a table give a column of its own to who has it and one to until when (`waitingFor`, `dueIn` of `ui/due.ts`): faces answer neither, and the clock at one does not say how late.
- A step without `people` is one nobody was chosen for: the route stands there and says so, with its `due`, it is never complete. So does one without `steps`.
- The compact form shows three people of a step, who sent it back and those it waits for first, and three or four steps; what is done before them
  is a tick with a number, what comes after them a number.
- A name appears once in a step: it is the key.
