---
name: Stepper
tier: block
group: Input
line: Form in several steps with a step list, Back, Continue and Finish
intent: [wizard, multi-step form, onboarding flow, checkout steps, stepper, steps, save then watch]
uses: [ActionBar, Button, Icon]
livewire: false
status: ready
laws: [chunking, goal-gradient-effect, law-of-uniform-connectedness, zeigarnik-effect]
---

# Stepper

A multi-step form frame: the step list (numbers, a check on done steps, the current one
highlighted; a compact vertical list in a narrow container), the current step's content, and a
Back / Continue / Finish bar. The page owns the current step and decides when it may be left. A new
step's content comes in from the side it lies on (D121).

## When to use it

- A task with a fixed order where a later step needs the earlier one: an import, a first set-up.
- The page decides when a step may be left and saves what was entered.

## Use something else when

- Everything fits on one screen: [DetailForm](../DetailForm/DetailForm.md).
- Views in any order: [Tabs](../../Tabs/Tabs.md).
- The stage a record has reached: [WorkflowStatus](../WorkflowStatus/WorkflowStatus.md).
- The progress of a running task: [JobProgress](../JobProgress/JobProgress.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Stepper.vue`, `stepper.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `ActionBar`, `Button`, `Icon` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `Stepper.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `steps` | `StepItem[]` | required | `{ key, title, description?, optional?, action? }`, from `stepper.ts` |
| `modelValue` | `string` | required | the current step's key, `v-model` |
| `canContinue` | `boolean` | `true` | the page's verdict on the current step. Continue stays enabled; a click with false emits `blocked`. Forward jumps in the list wait for it (the one boolean defaulting to true: the page validates, the frame trusts) |
| `busy` | `boolean` | `false` | a save runs: Continue and Finish spin, Back and the list are inert |
| `finishLabel` | `string` | `ui.finish` | the last step's button |
| `finishAction` | `string` | none | `data-action` of Finish: the livewire call the finish runs |
| `linear` | `boolean` | `false` | `false`: every step reached before is clickable; `true`: the list only goes back |

A step's `action` is the `data-action` Continue carries while that step is current (default
`continue`); set it to the call Continue runs on that step, e.g. `startJob`.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| default | `{ step, index }` | the current step's fields |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `key` | Continue, Back, or a click in the list |
| `finish` | none | Continue on the last step (Enter in a field included) |
| `enter` | `key` | a step became current, the first one on mount included |
| `blocked` | none | Continue or Finish (Enter in a field included) while `canContinue` is false; then the frame focuses the first `[aria-invalid="true"]` in the step |

## With livewire

The frame calls nothing; steps reach livewire through the page. **Save then watch** (D33) is a
pattern, not a step kind: the page binds `:model-value` and `@update:model-value` itself, and
when Continue leaves the saving step it sets `busy`, calls the mutation, and moves on only when
the call succeeded. The next step shows what the server does with it: a `JobProgress` on the
returned job id, or a live item. A refusal stays on the saving step with its message.

```vue
<Stepper :model-value="step" :steps="steps" :busy="busy" :can-continue="valid" @update:model-value="move">
  <template #default="{ step }">...<JobProgress v-if="step.key === 'run'" :target="live['jobs.item']" :id="jobId" @done="..." /></template>
</Stepper>
```

```ts
async function move(next: string) {
  if (step.value === 'review' && next === 'run') {
    busy.value = true
    try { jobId.value = (await connection.value.call(calls.startJob, {}, body)).id } catch (failure) { error.value = (failure as Error).message; return } finally { busy.value = false }
  }
  step.value = next
}
```

## Agent

Continue is `data-action="continue"`, or the step's `action` when Continue saves; Finish carries
`finishAction`. The current list item has `aria-current="step"`; the content panel is a region
named by the step's title and takes focus on every step change, so a screen reader hears the new
step and Tab reaches its first field. The frame is a `<form>`: Enter in a field continues.
Continue is never disabled, so an agent's click on a refused step ends in `blocked` and the
step's field error, as a user's does.

## Messages

`ui.back`, `ui.continue`, `ui.finish`, `ui.step`, `ui.optional`, `ui.done`.

## Gotchas

- A new step travels in from the end side, an earlier one from the start side (mirrored under
  `dir="rtl"` on the page or a box around it), over `--ui-duration`; the step before is gone at once. The slot keeps its element, so a field
  both steps render keeps its text. Until the motion ends the panel clips sideways, so a
  phone page does not widen: what a step hangs over the panel's edge is cut off that long.
- Show why next to the field on `blocked`, not in a toast; native constraints are reported by
  the browser first. Two layers refuse a step: the frame is a native `<form>`, so a field with a
  native constraint (`required`, `pattern`, `type="email"`) makes the browser refuse the submit,
  focus the field and show its message before the frame sees it; `blocked` fires for what only
  `canContinue` knows. A field that should not block needs no such attribute.
- Do not nest another `<form>` in a step: the frame is one.
- The frame keeps nothing across mounts: the page saves each step's data when Continue leaves
  it. A resumed draft mounts on the step to resume, and the frame counts the steps before it as
  done.
- The narrow layout follows the container (`@container`), not the viewport: a stepper in a
  drawer goes vertical on a desktop too.
