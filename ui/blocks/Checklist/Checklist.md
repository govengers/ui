---
name: Checklist
tier: block
group: Records
line: What has to be so before one can go on, or the plan of somebody at work
intent: [checklist, checks, preconditions, before publishing, before filing, readiness, plan of an agent, to do, what is missing]
uses: [Banner, Button, Checkbox, Icon, Skeleton]
livewire: false
status: ready
laws: [goal-gradient-effect, zeigarnik-effect, von-restorff-effect]
---

# Checklist

Checks with their state as a shape and in words, why, and the Button that settles each. Beside the title it says
whether one can go on: "2 still open, 1 warning", "1 warning" alone when nothing else is left, or "Nothing in the way". What was fine when the list came is one line,
"3 checks passed", that opens; a long list goes in groups, and a group that is fine is one line, too. With `plan` it is the plan of somebody at
work: every step in its order, and with `compact` one line, "Run the checkout tests, 4 of 7 done".

## When to use it

- Before something final: a return is filed, a truck leaves, a month is closed, an agent is published.
- What an agent has planned, what it does now and what comes next.

## Use something else when

- The person walks through it page by page: [Stepper](../Stepper/Stepper.md).
- The states of a record: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- What has happened, with time and person: [Activity](../Activity/Activity.md).
- One long call with a percentage: [JobProgress](../JobProgress/JobProgress.md).
- Only boxes to tick in a form: [Checkbox](../../Checkbox/Checkbox.md) in a group.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `checklist.ts` | always | the types, and the rule what stands in the way |
| `Checklist.vue`, `CheckRow.vue` | to change it | the list, one line of it |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Checklist.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | what the list is for: "Before you file" |
| `checks` | `readonly Check[]` | required | in their order |
| `plan` | `boolean` | `false` | steps one after the other: nothing is folded away, no groups, and the count is "4 of 7 done" |
| `compact` | `boolean` | `false` | one line with the check that counts now; it opens the list |
| `loading` | `boolean` | `false` | "Still checking" beside the title, and three lines as Skeleton while there are no `checks`; read again, those of before stay where they are |
| `error` | `string` | - | why the checks could not be read, with a Button that emits `retry`; empty is none |

`Check` is `{ key, label, state, text?, action?, to?, manual?, group? }`.

| `state` | Sign | Stands in the way |
|---------|------|-------------------|
| `open` | a circle | yes |
| `running` | a spinner | yes |
| `failed` | a circle with a mark, red | yes |
| `warning` | a triangle | no |
| `done` | a tick | no |
| `skipped` | a dash, struck out, not counted | no |

What was skipped has not passed: folded, it is counted apart, "3 checks passed, 1 skipped"; a `compact` one with nothing else has the dash.

`text` says what is wrong and with what, `action` names the way to settle it and `to` where that leads.
`manual` is a box that only a person can tick. `group` is the heading it stands under, "Invoices": from about eight
checks on; the groups keep the order in which they come first.

```vue
<Checklist ref="list" title="Before you file" :checks="checks" @settle="settle" @tick="(key, done) => tick(key, done)" />
<Button :variant="standing(checks).blocking.length > 0 ? 'secondary' : 'primary'" @click="file">File the return</Button>
```

```ts
async function file() {
  if (await list.value?.toFirst()) return // it shows what is still in the way
  // ...
}
```

`toFirst()` takes the person to the first check that stands in the way and answers `true`; `false` when
there is none. What is still open beside the title is red from then on, until nothing is in the way; a warning beside it is not. While the checks load, or when they
could not be read, it answers `true`, too: what nobody knows yet is not settled. So bind `loading` and `error`, or an empty list
lets everybody through. `standing(checks)` of `checklist.ts` answers `{ done, total, blocking, warnings, current }` for the page.

## Events

| Event | Payload | When |
|-------|---------|------|
| `settle` | `key` | the Button of a check without `to` |
| `tick` | `key`, `done` | a person ticked or unticked a `manual` one; the page moves its `state` |
| `retry` | none | the Button beside the `error` |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `detail` | `{ check }` | under the words of a check: the lines that differ, a comparison |
| `end` | `{ check }` | at the end of a check without an `action` of its own: the [Menu](../../Menu/Menu.md) that moves a step of a plan or takes it out |

## Motion

A sign turns into the next one in its place (`ui-swap`), a fold opens in `--ui-duration`. No line moves by itself: a
check that had a `text` keeps the room of that line when its next state comes without one. Better give every state one.

## Texts

`ui.doneOf`, `ui.checksLeft`, `ui.checksReady`, `ui.checksWarnings`, `ui.checksSkipped`, `ui.checksLoading`, `ui.retry`, `ui.checkOpen`, `ui.running`, `ui.done`, `ui.checkWarning`, `ui.checkFailed`, `ui.skipped`, `ui.checksPassed`,
`ui.checksAllPassed`, `ui.fieldTick`.

## Agent

A group with `title` as its name; each line has `data-check` with its key and `data-state`, a box its key
as `name`. The Buttons carry no `data-action`: they lead somewhere, the call is made there.

## Accessibility

The state is the name of the sign. What is settled or goes wrong while one is here is said politely with the new
count, except in a plan, which its [Activity](../Activity/Activity.md) tells.

## Gotchas

- A check that is settled while the list is on the screen keeps its line and gets its tick; it is folded away
  the next time the list is opened, or when it gets another `title`. So nothing moves under a reader.
- Say what is so, not what to do: "Pallets 9 and 12 are not scanned", with the Button "Scan them". Change the
  `label` together with the state: "All 14 pallets are scanned".
- Do not disable the Button after the list: let it call `toFirst()`. A grey Button does not say what is missing. It is `secondary` while something is in
  the way and `primary` once one can go on, so that the eye goes to what is missing first.
- A warning never blocks. When it has to, it is `failed`. Put warnings after what blocks: the list keeps your order.
- After the last step the list is a record: pass its checks without `manual` and `action`, or a box can still be unticked.
