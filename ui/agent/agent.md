---
name: agent
tier: primitive
group: Agents
line: Names the actions of a page, finds a target on screen and acts on it
intent: [action registry, app map, useAgentAction, agent actions, drive plan, drive step, agent surface]
uses: [modal, shortcuts, tempo]
livewire: false
status: ready
laws: [mental-model]
---

# agent

What an application offers to an assistant, and what Spotlight, Tour and AgentCursor share: the words for
actions, steps and targets, the list of what the open page can do, and the hand that presses and types. A
folder of modules without a component, copied as it is.

## When to use it

- Every page with an action binds it once, so that chat, guide and drive use the same name.
- The whole set-up, page and server:
  [Adding the in-app agent](../../patterns/adding-the-in-app-agent.md).

## Use something else when

- The part people see: [AgentDock](../blocks/AgentDock/AgentDock.md), [Tour](../blocks/Tour/Tour.md),
  [AgentCursor](../AgentCursor/AgentCursor.md) or [Spotlight](../Spotlight/Spotlight.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `types.ts`, `registry.ts` | to use it: skim; to change it: read | actions, plans, targets; what the open page can do |
| `act.ts`, `answer.ts`, `control.ts`, `refusal.ts`, `layer.ts`, `glide.ts` | only when changing Spotlight, Tour or AgentCursor | press and type, what the page made of it, and why it did not work; stand above an open dialog; travel |

Do not load:

| Skip | Why |
|------|-----|
| `agent.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Use

- A page folder exports `actions.ts` with its `AgentAction[]`; the page binds handlers with
  `useAgentAction(action, run)` while mounted.
- `resolveTarget(target)` answers the element a person can see and reach, or `null`. The project's
  `scripts/app-map.ts` (from `templates/project/`) imports every `actions.ts`.
- A step carries the words for both ways: `say` while the agent does it ("Searching for Hartwig
  Metallbau"), `ask` when the person does it ("Type the customer's name").

| File | Gives |
|------|-------|
| `types.ts` | `AgentAction`, `AgentPage`, `AppMap`, `DriveTarget`, `DriveStep`, `DrivePlan`, `PlacedStep`; `selectorOf`, `resolveTarget`, `came`, `openDialog` |
| `registry.ts` | `useAgentAction`, `boundActions`, `findAction` |
| `act.ts` | `press`, `fill` and `strike` (keys), which answer a `Refusal` when it did not go through; `blocked` |
| `answer.ts` | `answerTo(control)`: what the page makes of a press; `fieldRefusal` |
| `control.ts` | `controlOf`, `nameOf`: the control of an element, and what a person calls it |
| `refusal.ts` | `Refusal`, `Failure` and `refusalText`, the sentence about it (`ui.plan…`) |
| `layer.ts` | `useLayer`: a manual popover that moves into the open dialog and stays on top |
| `glide.ts` | `useGlide`: one clock for what travels together, on the look's time and curve |

## Gotchas

- Names equal livewire call names. A page that invents another name breaks the shared
  vocabulary of chat, driver and server tools.
- Under an open modal dialog only the dialog is searched: the rest of the page is inert.
- A press is over when the page has answered. While the button, its form or its dialog says `aria-busy`
  (`loading` of Button does) nothing counts yet, for up to 30 s; what then stands in a new `role="alert"`
  was a no, in the page's own words. A mutation that shows neither looks done at once.
- An alert counts when it stands in a part of the page the button stands in too (form, dialog, `section`, page), in no part
  at all, or in a Toast. What goes wrong in another part is not the answer to this press.
- The same refusal that is still standing after another press is a refusal again. A Toast from before is none.
- `answerTo(control)` gives the same for a press of the person: call it before the press, its answer after.
- What has no button is a step of `keys` with `until`, what is there afterwards: `['Space', 'ArrowRight', 'Space']` on a card and
  `[data-board-column="review"] [data-board-card="12"]`. The keys are those of the piece's card; while a thing is lifted
  (`data-lifted`) nothing counts as there. No key is pressed once `until` is there: somebody
  who pressed one of three "A week later" by hand gets two more, not three.
- Keys count from a place, so give it: `from`, the thing where the keys begin (`[data-board-column="doing"] [data-board-card="12"]`).
  Where somebody has carried it elsewhere, the page's own Undo (Mod+Z, up to three times) brings it back there first. Does
  that not help, no key is pressed and the answer is `still`.
- `press` asks once more at the last moment: a button that was taken out of use meanwhile is not pressed. A box that its
  own button covers, a FileTile, is pressed on that button, as a finger would.
- `fill` leaves the field afterwards, as a person does, so that a rule on blur runs.
- The browser lets no script choose a file; `fill` says so.
