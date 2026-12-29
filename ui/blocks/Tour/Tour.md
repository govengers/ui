---
name: Tour
tier: block
group: Agents
line: Leads a person through a plan on the real page
intent: [product tour, onboarding tour, guided tour, walkthrough, first steps, feature introduction, demo script, step by step guide]
uses: [Button, Spotlight, agent]
livewire: false
status: ready
laws: [goal-gradient-effect, paradox-of-the-active-user, zeigarnik-effect]
---

# Tour

Runs a `DrivePlan` with the person's own hands. At every stop a small card stands beside the button or the
field and says what to do there; the tour goes on when it is done. It opens other pages by itself, survives
a reload, and is left with one press.

## When to use it

- The first use of a page or a feature, a story through a sample, "Show me" on an answer of an assistant.
- The steps are known: a plan from an assistant, or a constant beside the page.

## Use something else when

- One thing is pointed at: [Spotlight](../../Spotlight/Spotlight.md).
- The assistant does the steps while the person watches: [AgentCursor](../../AgentCursor/AgentCursor.md).
- What a release brought: [WhatsNew](../WhatsNew/WhatsNew.md).
- The steps are a form in parts: [Stepper](../Stepper/Stepper.md).
- An empty page has to say how to begin: [EmptyState](../../EmptyState/EmptyState.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Tour.vue`, `walk.ts`, `tour.ts` | to use it: skim; to change it: read | the behaviour; `walk.ts` is when it goes on, `tour.ts` the stops of a plan and what is remembered |
| the cards of `Spotlight`, `agent` | when their props show up here | the drawing; what a step is |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Tour.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `plan` | `DrivePlan \| null` | required | the steps; `null` ends it without a word. The same steps in a new object, or with other words, do not start it over |
| `remember` | `string` | none | a name in this browser: it goes on after a reload or on the next page that mounts it, and `tourSeen(name)` knows later that it was finished or left |
| `acts` | `boolean` | `false` | the button does the step ("Do it for me"): for a demonstration, not for real data |
| `closing` | `string` | none | a last sentence in the middle of the page, with "From the start" |

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `step` | `index: number` | a stop begins |
| `done` | none | the last stop is done, or its closing sentence is closed |
| `close` | `index: number` | the person left at this stop |

## Steps

| Kind | What the person sees, and what goes on |
|------|----------------------------------------|
| `navigate` | nothing: the page is opened before the next stop. The stops after it stand where the person has come to by then |
| `spotlight` | a sentence and Next |
| `click`, `pause` | a sentence and a quiet Skip; a press on the target goes on, and so does another way that brings what the next stop shows. Skip goes past everything that only this press would have opened, and is not there where nothing lies behind it. A `click` with `until` is also done when that is there: the first result of a search is opened with Enter from the field more often than by a press |
| `fill` | a sentence, the focus in the field; a value goes on, for a tick or a switch the state the plan names. What the plan names, typed to the letter, goes on by itself after 400 ms: nobody leaves the field of a search before they see its results. Next stands there as soon as the field holds it, Skip before that, but not where the field is `required`: the form would only refuse later. A message field that the page empties because it was sent, by Enter or its button, is done, and so is what the plan still says about its form |
| `keys` | a sentence and a quiet Skip; goes on as soon as `until` is there, by mouse, finger or keys: a card that was dragged, a change that was undone. Not while the thing is in the hand. With `acts` the button presses the `keys`; a step with `from` takes back first what was put in the wrong place by hand, and the card does not lie on what `clear` names. Where the keys changed nothing the card says so, and what to do by hand |
| `wait` | the sentence, no button; goes on as soon as the target is there, and is not counted. After 15 s the card says that it is not on the page yet, and offers Skip and Back |

The sentence is the step's `ask`, else its `say`. It says what to do, not that it is easy: "Press Take in: the
bike goes on the list". A tour of one stop is a hint: no count, and "Got it" in place of Skip.

## Keys

| Keys | What it does |
|------|--------------|
| Arrow Right, Arrow Left | in the card: the button, Back |
| Enter | in a field that is asked for: on to the next one, and nothing while it is empty. It sends a form only from its last field |
| Tab, Shift+Tab | from the card into the target and back |
| Escape | leaves the tour; an open dialog stays open. At a stop that asks to close a dialog (its target is the X, `data-modal-close`) it closes the dialog and goes on |

## Motion

Spotlight's: ring and light travel to the next target, the card fades out and in beside it. What the person
did stays in sight for 400 ms before the tour goes on, and for 1.5 s where it leaves the page; the card goes with
a target that went with the press. Where something is to be
moved the page stays bright and the card stands at its edge. Under reduced motion nothing travels.

## Agent

The card carries `data-agent-ui`: no plan can press its buttons. The plan is the one AgentCursor runs, so
"Show me" and "Do it" on the same answer need no second list of steps.

## Texts

`ui.next`, `ui.back`, `ui.done`, `ui.close`, `ui.planLooking`, `ui.notHereYet`, `ui.tourElsewhere`, `ui.tourThere`,
`ui.tourSkip`, `ui.tourDo`, `ui.tourAgain`, `ui.tourLeave`, `ui.tourGotIt`, `ui.tourWaits`, and the reasons `ui.plan…` of `agent`.

## Gotchas

- One tour at a time: end the one that is open before a hint starts.
- The words of a stop may change while it stands there, a figure that counts along. What the person's own press
  changes is not told at the stop they leave: its words stay as they were until the next stop.
- Mount it in the shell, not on a page, when the tour goes over several pages; or give it `remember` and
  mount it on each of them.
- To show it once: `<Tour :plan="tourSeen('orders') ? null : plan" remember="orders" />`. `forgetTour('orders')`
  lets it start again.
- It follows the person. Who sends the form early, or opens the page of a later stop, finds the tour there;
  who closes the dialog a press had opened is asked for that press again.
- A target that is gone for another reason offers Back to the last stop that can be shown, and Skip; the
  tour goes on by itself once the target is there. On another page it offers the way back, also where
  something with the same name stands on that page.
- Back leads to the stop before, and not past one that is over: once a form is sent and closed, a request approved
  or a card moved, there is no Back. What was done is taken back by the page, with Undo.
- With `acts` a button that is out of use, or one of the agent's own, is no step done: the card says why and stays.
- A press goes on once the page has answered: it waits while the button, its form or its dialog says
  `aria-busy`, and its buttons are out of use meanwhile. A form that refuses leads back to the field it means, where the
  tour has asked for it; else, and for a server that refuses, it stays at its button and the card says why.
- Let the last stop point at what was made, by its own key (`[data-key="1183"]`), not at the first row: who
  passed over the work would be told that something else is it.
- Four to seven stops. A tour says where things are, not what every field means: that belongs in the
  field's hint.
