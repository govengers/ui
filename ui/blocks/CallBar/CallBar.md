---
name: CallBar
tier: block
group: Conversation
line: A call, a running time or an agent at work, in the frame while the view changes
intent: [call bar, ongoing call, active call, voice call controls, mute, hang up, time tracking, running timer, stopwatch bar, now playing bar, agent at work, background task]
uses: [Button, focus, format, Icon, now]
livewire: false
status: ready
laws: [zeigarnik-effect, fittss-law]
---

# CallBar

Something that keeps running while one works elsewhere: who or what, since when, two or three controls and one
way to end it. A press on the name leads back to it. It says what it knows and does nothing by itself: the
call, the clock and the agent belong to the page.

## When to use it

- A talk or a call, at the foot of the sidebar, or over the tabs of a phone.
- Time that is taken for a task, with Pause in `controls`.
- An agent that works on something longer than one stays to watch.

## Use something else when

- A job with a known length that nobody ends: [JobProgress](../JobProgress/JobProgress.md).
- A mode everybody must keep in mind: [ImpersonationBanner](../ImpersonationBanner/ImpersonationBanner.md).
- The agent's steps and questions: [AgentDock](../AgentDock/AgentDock.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `CallBar.vue` | to change it: read | all of it |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `CallBar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | required | who or what: "Seun Adeyi" |
| `label` | `string` | required | the bar's name for assistive technology: "Call with Seun Adeyi" |
| `startedAt` | `string` | - | ISO; the clock counts from here, so it is right after a reload, too |
| `state` | `'starting' \| 'running' \| 'held' \| 'lost' \| 'ended'` | `'running'` | `starting` has no clock yet; in the last three it stands at `until` |
| `until` | `string` | - | ISO; when it was held, lost or ended |
| `note` | `string` | - | one short line while it runs: "Leyla is speaking", "31 of 64". The other states say their own |
| `heldLabel` | `string` | `ui.callHeld` | what `held` is called: "Paused" for a time that is taken |
| `speaking` | `boolean` | `false` | three small bars move in place of the icon; `note` says who it is |
| `icon` | `IconName` | `'headphones'` | |
| `endLabel` | `string` | `ui.callLeave` | what ends it: "Stop the time" |
| `endIcon` | `IconName` | `'phone-off'` | with another one the Button is not red: red is for hanging up |
| `ending` | `boolean` | `false` | the call that ends it is on its way: its Button waits and a second press does nothing |
| `actions` | `{ mute?, end? }` | - | the names of the calls, as `data-action` |
| `v-model:muted` | `boolean` | - | whether the reader is not heard; without a value there is no such Button |

```vue
<CallBar v-if="talk" v-model:muted="muted" :title="talk.name" :label="`Talk in ${talk.name}`" :started-at="talk.startedAt" @open="show()" @end="leave()" />
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | none | the name was pressed: back to it. When nobody listens the name is a text and no Button |
| `end` | none | it is to end. Set `ended` for two or three seconds, then take the bar away. When nobody listens there is no Button for it |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `lead` | none | in place of the icon: a face |
| `controls` | none | before the others: Pause, a screen that is shared |

## Motion

It rises from below when it starts, and goes without a movement: `ended` has told it before. While somebody speaks three bars move; with reduced motion they stand at three heights.

## Texts

`ui.callStarting`, `ui.callHeld`, `ui.callLost`, `ui.callEnded`, `ui.callUp`, `ui.callBack`, `ui.callGoesOn`, `ui.callMute`, `ui.callUnmute`, `ui.callLeave`.

## Agent

A region with its `label`. The Button that leads back is named by the `title`; time and `note` are its description, read
when one comes to it, because both change all the time. A change of `state` is said once, also that somebody is there and that it goes on. `ended` leaves nothing to press but the
name, and the focus of the Button that ended it goes there.

## Gotchas

- Put it into the frame of the application, outside the view that changes, or it starts anew with every page.
- To pause and go on, move `startedAt` by the length of the pause; the bar counts from there. Ended while it was held, `until` stays as it was: the pause is no work.
- `label` names the call and not its state ("Call with Bo Li"): the bar says "Reconnecting" itself, and again when the line is back.
- At the foot of the column (`navFooter` of [AppShell](../../AppShell/AppShell.md)) it keeps the inks of the page: the ground is its own.
- Where the name and the controls have no room beside each other, in a sidebar of 16rem, the controls go under it, and the bar keeps its height when a short `note` comes and goes. A long name takes three lines and the `note` two before they are cut.
