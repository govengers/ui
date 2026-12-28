---
name: AgentCursor
tier: primitive
group: Agents
line: Visible pointer that carries out a plan on the page, step by step
intent: [drive mode, autopilot, do it for me, agent cursor, visible automation, agent clicks for me, replay steps]
uses: [Spotlight, agent]
livewire: false
status: ready
laws: [cognitive-bias, flow, teslers-law]
---

# AgentCursor

Drive mode made visible (D25, D27): a pointer moves to each target of a `DrivePlan` at human
pace, the Spotlight says what it does, clicks are real `click()`s and values are typed character
by character. The submit of a mutating action pauses on its button until the user clicks it or
presses Go. Any press or key outside the agent's own UI stops the plan: the user took over.

## When to use it

- The agent works for the person, who watches and confirms each change.
- Any press or key of the person stops the plan.

## Use something else when

- The person clicks and the app only shows where: [Spotlight](../Spotlight/Spotlight.md).
- Chat and plans together: [AgentDock](../blocks/AgentDock/AgentDock.md), which contains it.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `AgentCursor.vue`, `cursor.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Spotlight`, `agent` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `AgentCursor.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `plan` | `DrivePlan \| null` | required | a new plan starts at step 1; `null` stops |
| `speed` | `number` | `1` | 1 is human pace: 350 ms per move, 40 ms per character, 500 ms before a click |
| `unattended` | `string[]` | none | mutating actions whose click runs without a pause, from `DESIGN.md` (D27) |

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `step` | `index` | a step starts |
| `navigate` | `path` | a `navigate` step; push the route (`router.push`) |
| `done` | none | the last step went through |
| `stopped` | `index` | `stop()`, the close button, Escape, or user input outside `[data-agent-ui]` |
| `error` | `message` | a target was still missing after 2 s, or a `click` or `fill` aimed at the agent's own UI |

## Exposed

`stop()` and `resume()` (runs the plan again from the step it was stopped at).

## Steps

| Kind | What the cursor does |
|------|----------------------|
| `navigate` | emits `navigate`, waits a frame; the next target gets 2 s to render |
| `spotlight` | points and shows `say` for 1.5 s |
| `click` | points, waits, clicks; pauses first on a mutating control (below) |
| `fill` | points, focuses, types with an `input` event per character; a `<select>` gets its whole value and `change` |
| `pause` | points and waits for the user: a click on the target, or Go |

## Agent

The step engine is `cursor.ts` (`createDriver`): plain async code with injected effects,
tested without a DOM. The pause rule (D27, D52, D108) looks at the element that gets the click,
not at how the plan names it, so `{ action }`, `{ field }` and `{ selector }` follow the same rule:

| The element | The click |
|-------------|-----------|
| carries or sits in a `data-action` | pauses unless the page bound that action with `useAgentAction` and declared it not mutating, or it is in `unattended`; an action no page bound counts as mutating |
| has no action and submits a form | pauses |
| anything else | runs |
| sits in `data-agent-ui` | the plan fails (`target belongs to the agent UI`), a `fill` too |

A click by the user on the paused target counts as Go and is not repeated.
Plans come from the server-side agent on the message (D26, D28); the cursor only executes them.

## Messages

`ui.go`, `ui.stepOf`, `ui.confirmStep` (the pause text when a paused click has no `say`).

## Gotchas

- Mark everything that belongs to the agent with `data-agent-ui` (AgentDock does it for itself,
  Spotlight for its bubble); any other control the user presses stops the plan.
- An action no page bound pauses like a mutating one: bind the page's actions with
  `useAgentAction` (`mutating: false` for a filter or a sort) so drive runs them freely.
- A mutating control that is neither a submit nor inside a `data-action` runs without a pause:
  nothing on the element says what it does. Give every mutating control its `data-action` (D23).
- A `fill` never pauses (D27: filling runs freely). A field that saves on change, such as a status
  select in a row, is written at once: let a plan `pause` on it instead.
- A plan cannot press Send, Go or Approve: `click` and `fill` fail on everything marked
  `data-agent-ui`; `spotlight` and `pause` may point there.
- Typing sets `value` and fires `input`: Vue's `v-model` follows, a component that listens only
  to `keydown` does not.
- Targets resolve with `resolveTarget`, the first visible match: the hidden menu items of other
  rows are skipped. Visible is not on top: behind an open modal's backdrop an element still
  counts, so a plan that opens a dialog should target the dialog's own controls by a name the
  page behind does not use.
- Under reduced motion the pointer jumps instead of gliding; the pace stays the same.
