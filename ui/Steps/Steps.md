---
name: Steps
tier: primitive
group: Records
line: Steps that go one way, as segments of one bar with their names
intent: [steps, progress of a process, stages, track, timeline of states, step indicator]
uses: [fit, Icon]
livewire: false
status: ready
laws: [goal-gradient-effect, chunking]
---

# Steps

What is behind one, where one is and what comes: a bar in equal segments, the name of each step under
its own, with a line for the date or the person. The current segment is thicker than the others, so it stands
out without its colour, too. Where the names have no room it is one line, the bar with the current name and
"3 of 7", which opens into the whole list; a step that is wrong stands under it by its name. It shows and leads
back; it decides nothing.

## When to use it

- As the head of something that goes in steps: a booking, a delivery, an application.
- `compact` in the row of a table: the bar and the current name.
- `list` at the side of what the steps belong to: one under the other, each with its sign.

## Use something else when

- A form in parts, with Back and Continue: [Stepper](../blocks/Stepper/Stepper.md), which draws its steps with this.
- The state of a record with what may happen next: [WorkflowStatus](../blocks/WorkflowStatus/WorkflowStatus.md), too.
- People who have to agree: [ApprovalRoute](../blocks/ApprovalRoute/ApprovalRoute.md).
- Points in any order: [Checklist](../blocks/Checklist/Checklist.md).
- A share of a whole: [ProgressRing](../ProgressRing/ProgressRing.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `steps.ts` | always | the type of a step |
| `Steps.vue` | to change it | the bar, the line and the list |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Steps.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `steps` | `readonly Step[]` | required | `{ key, label, state, text?, tone?, open? }`, two to about nine |
| `label` | `string` | required | what the steps belong to: "Status of the order" |
| `compact` | `boolean` | `false` | the bar and the current name, nothing to press: one picture whose name says it all |
| `list` | `boolean` | `false` | one under the other with a sign each, without the bar; give it 12rem or more |

`state` is `done`, `current`, `upcoming`, `failed` or `skipped`. The current segment is an outline, so that "4 of 4" does
not look finished and nothing looks half done. `tone` colours it and fills it when it says more
than "here": `success`, `warning`, `danger`, `neutral`; `info`, in work, is an outline too. `open` makes a step a button.

`focus()` puts the focus on the current step, for a press whose Button is gone.

## Events

| Event | Payload | When |
|-------|---------|------|
| `go` | `key` | a step with `open` was pressed |

## Slots

None.

## Motion

A segment fills from its start in `--ui-duration-slow` once it is behind one. Nothing moves on the first paint.

## Texts

`ui.positionOf`, `ui.done`, `ui.failed`, `ui.skipped`.

## Agent

An ordered list with `label` as its name; the current step has `aria-current="step"`. The narrow line is a button
whose name says all of it: "Steps: Tax settings, 3 of 7"; `compact` also names what failed.

## Gotchas

- Below about 7.5rem for each name it takes the narrow form, measured in its own box: seven steps in a drawer are narrow, also on a desktop.
- A name says a thing or a state, in one or two words; it wraps and is never cut.
- A way out ("Cancelled") is no step after "Shipped": leave it out until it happened, then end with it.
