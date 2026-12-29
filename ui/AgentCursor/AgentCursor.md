---
name: AgentCursor
tier: primitive
group: Agents
line: A pointer that carries out a plan, step by step
intent: [drive mode, autopilot, do it for me, agent cursor, visible automation, agent clicks for me, replay steps]
uses: [Button, Icon, Spotlight, agent, focus]
livewire: false
status: ready
laws: [cognitive-bias, flow, teslers-law]
---

# AgentCursor

The assistant works on the page while the person watches: a pointer goes to each target of a `DrivePlan`
at human pace, one line says what it does, clicks are real clicks and texts are written letter by letter.
Before anything changes data it stops at the button and says what that does: the person presses the button
themselves, or takes over. The first press or key outside its own line stops it, and Continue goes on from there.

## When to use it

- The person asked for something to be done and wants to see it happen.
- The work is on pages the person knows, with their buttons and fields.

## Use something else when

- The person does the clicks and is only shown where: [Tour](../blocks/Tour/Tour.md).
- One thing is pointed at: [Spotlight](../Spotlight/Spotlight.md).
- Chat and plans together: [AgentDock](../blocks/AgentDock/AgentDock.md), which contains it.
- Nobody has to watch: the server does it and [JobProgress](../blocks/JobProgress/JobProgress.md) shows how far it is.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `AgentCursor.vue`, `cursor.ts`, `takeover.ts` | to use it: skim; to change it: read | the behaviour; `cursor.ts` is the engine without a DOM, `takeover.ts` what counts as taking over |
| the cards of `Spotlight`, `agent` | when their props show up here | the drawing, the steps and what a control can take |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `AgentCursor.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Example

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import AgentCursor from '@/ui/AgentCursor/AgentCursor.vue'
import type { DrivePlan } from '@/ui/agent/types'

const router = useRouter()
const plan = shallowRef<DrivePlan | null>(null)
/** The answer of the agent brings the plan; its targets are the names on the page. */
function carryOut(): void {
  plan.value = { goal: 'Add Hartwig Metallbau from Fulda', steps: [
    { kind: 'navigate', path: '/customers', say: 'To the customers' },
    { kind: 'click', target: { action: 'newCustomer' }, say: 'This opens a new one' },
    { kind: 'fill', target: { field: 'name' }, value: 'Hartwig Metallbau', say: 'As it stands on their letter' },
    { kind: 'click', target: { action: 'createCustomer' }, say: 'This adds Hartwig Metallbau to your customers.' },
  ] }
}
defineExpose({ carryOut })
</script>

<template>
  <AgentCursor :plan="plan" @navigate="(path) => router.push(path)" @done="plan = null" />
</template>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `plan` | `DrivePlan \| null` | required | a new plan starts at step 1; `null` ends it without a word and clears the screen: no `stopped`, no Continue |
| `speed` | `number` | `1` | 1 is human pace: 40 ms per letter, 2 s for a long text, 500 ms before a click, and 30 ms for each letter of what a step says: its sentence can be read, and a click comes after it |
| `unattended` | `string[]` | none | mutating actions whose click runs without a question, from `DESIGN.md` |

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `step` | `index: number` | a step starts |
| `navigate` | `path: string` | a `navigate` step, for a page that does something on the way: then it pushes the route itself. Where nobody listens the cursor does (`router.push`) |
| `asks` | `waiting: boolean` | it stands at a button and waits for the person; `false` once they answered. A `step` or an end takes it back, too |
| `done` | none | the last step went through |
| `stopped` | `index: number` | "Take over", Escape, `stop()`, or the person used the page: then once their press has gone through, so that a dock that comes back over the page takes nothing from it |
| `error` | `message: string` | a step did not go through; the sentence it shows at the field |

## Exposes

`stop()` and `resume()`. `resume()` runs the plan from the step it stopped at. It emits `step` before it looks for the
target, for a page that lies under the dock until then; if that target is gone since, it begins at the click or the page that brings it back. A field the person has changed since they
took over, emptied too, keeps what they left: the plan goes on behind it. A press that is still on its way to the
server is waited for and never sent a second time.

## Steps

| Kind | What the cursor does |
|------|----------------------|
| `navigate` | goes to the path, or emits `navigate` where the page listens; the next target gets 2 s to render |
| `spotlight` | points and shows `say` for 1.5 s |
| `click` | points, waits, clicks; a mutating control (below) it leaves to the person |
| `fill` | writes a text; takes an option of a Select, a Combobox or a ValuePicker by value or by its words; `true` and `false` for a Checkbox or a Switch; a radio by value or label |
| `keys` | asks first, always: nobody has declared what keys do. After Continue it presses them on the target, 300 ms apart, and waits up to 2 s for `until`; what the person moves meanwhile by hand counts, and with `from` it is brought back first where it stands elsewhere |
| `wait` | up to 15 s until the target is there: the answer of a call |
| `pause` | points and waits for the person: a press on the target, or Continue in the line |

## Keys

| Keys | What it does |
|------|--------------|
| Enter | while it asks, the focus is on the button it asks about: Enter is the yes |
| Escape | takes over; a dialog under it stays open. Pressed again it takes the line away and is the page's again |
| any other key | takes over, except a modifier, the volume, a copy and a picture of the screen |

## Motion

Ring and pointer leave and arrive together, on a slight bow, in 200 to 400 ms by distance, on the look's
curve; the pointer dips when it presses. Under reduced motion it jumps; the pace stays the same, because
the person still has to read along.

## Agent

What asks first is read from the element that gets the click, not from how the plan names it (D108):

| The element | The click |
|-------------|-----------|
| carries or sits in a `data-action` | asks, unless the page bound that action with `useAgentAction` and declared `mutating: false`, or it is in `unattended`; an action no page bound, or that says nothing about it, counts as mutating |
| has no action and submits a form | asks |
| anything else | runs |
| sits in `data-agent-ui` | the plan fails, a `fill` too |

It asks at the button itself: the line says what the press does and "Press Create customer if that is right", and
the press of the person is the yes, once. There is no second button for it. What the cursor had typed and the person
has changed since is theirs: the line then says that what stands there now goes out. Only what no key can press, such as a
row, brings its answer along in the line, and so does a `pause`. When another record comes under the ring while
it asks, the question ends, nothing is pressed and the line says so; Retry asks again. A step that did nothing never counts as done: a disabled button gets 2 s, a form that refuses says which field and why,
a field that did not keep its value fails. A press waits for the answer of the server, up to 30 s, and what
the server refused stands there in its own words. Plans come from the server-side agent on the message; the
cursor only carries them out.

## Texts

`ui.positionOf`, `ui.stepOf`, `ui.takeOver`, `ui.continue`, `ui.done`, `ui.retry`, `ui.close`, `ui.confirmStep`,
`ui.planLooking`, `ui.planStopped`, `ui.planPress`, `ui.planRefused`, `ui.planFailed`, `ui.planOwn`, `ui.planMoved`, `ui.planDisabled`, `ui.planReadOnly`,
`ui.planOption`, `ui.planUnsupported`, `ui.planUnchanged`, `ui.planNotEmptied`, `ui.planInvalid`, `ui.planUnanswered`,
`ui.planChanged`, `ui.planBroke`, `ui.tourWaits`.

## Gotchas

- Mark everything that belongs to the agent with `data-agent-ui`; any other control the person presses
  stops the plan.
- Bind the page's actions with `useAgentAction` (`mutating: false` for a filter or a sort), or every one
  of them asks first.
- Let a plan end by showing what was made (`spotlight` on its row). That line is a receipt: a check and Close, nothing to take over.
- Steps are counted as the dock counts them: those with a `say`; one without belongs to the one before it.
- Give rows a `data-key` (`Table` does): a row drawn anew is then known as the same one.
- A mutating control that is neither a submit nor inside a `data-action` runs without a question: nothing
  on it says what it does. Give every mutating control its `data-action`.
- A `fill` never asks. A field that saves on change, such as a status in a row, is written at once: let a
  plan `pause` on it instead.
- A file cannot be chosen for the person, the browser forbids it: that step fails and says so.
- In an open dialog only what is in the dialog can be a target; a plan closes it before it goes on behind.
- It can only wait for a call that shows: `loading` on the button, `aria-busy` on the form or the dialog.
- Stopped or failed, the focus is on the control it was at, so that the person types on from there.
- The failure stands at the field with Retry until the person closes it; show it nowhere else. What the form or the
  dialog says itself is not said twice: the line then says that it did not go through, `error` carries it all.
