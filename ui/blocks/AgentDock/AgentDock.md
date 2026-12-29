---
name: AgentDock
tier: block
group: Agents
line: The app's agent: its answers with sources, its work, approvals, guided plans
intent: [chatbot, assistant, streaming reply, tool calls, human in the loop, agent dock, chat panel, in-app agent, ask the assistant, guide mode, drive mode, take over, stop the answer, agent steps, what is the agent doing, approve, confirm a write, starter questions, empty chat, retry an answer]
uses: [agent, AgentCursor, Avatar, Button, changed, Citation, Composer, CopyButton, DecisionCard, Disclosure, focus, format, Icon, Markdown, Menu, MessageList, now, submit, Tour]
livewire: true
status: ready
laws: [cognitive-bias, paradox-of-the-active-user, doherty-threshold]
---

# AgentDock

The panel of the agent of an application, in the AppShell's `dock` slot or as a page. The question stands in a quiet box, the
answer runs over the whole width: one line for its work, the text with the numbers of its sources, writes that wait
for a yes, and a plan the agent shows on the page or carries out in front of the person. [MessageList](../MessageList/MessageList.md) draws the
thread, [Composer](../Composer/Composer.md) writes to it.

## When to use it

- The application has an agent on the server: people ask, see what it does and approve what it writes.
- In the shell's `dock` slot, so that it stays while the page changes. Given a width of more than 46 rem it is a page
  with a column one can read.
- The whole set-up, page and server: [Adding the in-app agent](../../../patterns/adding-the-in-app-agent.md).

## Use something else when

- People write to each other: [MessageList](../MessageList/MessageList.md) with [Composer](../Composer/Composer.md).
- Leading somebody through a page without a chat: [Tour](../Tour/Tour.md); one control: [Spotlight](../../Spotlight/Spotlight.md).
- One proposal of an agent beside the record it concerns: [DecisionCard](../DecisionCard/DecisionCard.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `dock.ts`, `steps.ts`, `approval.ts` | always: skim | the types of a message, a step and an approval |
| `AgentDock.vue`, `AgentDock.css` | to change it | the panel, its one status, focus |
| `AgentAnswer.vue`, `reveal.ts` | how an answer looks | its parts, the even pace of a text that arrives in lumps |
| `AgentSteps.vue`, `AgentRunning.vue`, `AgentPlan.vue`, `AgentApproval.vue`, `AgentReplies.vue`, `AgentModes.vue` | that part | one file each |
| `asking.ts`, `plans.ts`, `edge.ts` | what is sent, how a plan runs, the width | one file each |
| the cards of `Composer`, `MessageList`, `Citation`, `DecisionCard`, `Tour`, `AgentCursor` | when their behaviour shows here | what the parts do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `AgentDock.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `conversation` | `LiveTarget<never, ListResponse<Message>>` | required | the thread, e.g. `live.conversation`; read without parameters, shown oldest first |
| `conversationId` | `string` | - | which one it is, where the same read brings another conversation later: what is not sent yet and the reader's place belong to it |
| `send` | `MutationTarget<NoParameters, AgentQuestion, unknown>` | required | e.g. `calls.sendMessage`; body `{ text, mode, about? }`, `about` are the ids of the chips. `mode` is the one that was set when Send was pressed, also when the question waited |
| `cancel` | `MutationTarget<NoParameters, undefined, unknown>` | - | ends the answer being written; without it there is no Stop |
| `retry` | `MutationTarget<{ id: string }, undefined, unknown>` | - | runs the newest answer again, with its id: Retry under a failed one, "Answer again" under a good one |
| `renew` | `MutationTarget<NoParameters, undefined, unknown>` | - | begins a new conversation, from the plus in the head |
| `planOf` | `(message) => DrivePlan \| undefined` | - | the plan of an answer. With it the person also chooses what the agent does with a question (`mode`) |
| `modes` | `AgentMode[]` | `['chat', 'guide', 'drive']` | the ones your server tells apart. With one or none there is no choice beside the field: a mode that changes nothing is a promise nobody keeps |
| `stepsOf` | `(message) => AgentStep[] \| undefined` | - | what the agent did or does for an answer |
| `sourcesOf` | `(message) => CitationSource[] \| undefined` | - | what an answer rests on: `[1]` in its text opens the first ([Citation](../../Citation/Citation.md)) |
| `approvalOf` | `(message) => AgentApproval \| undefined` | - | the writes an answer waits for or waited for |
| `decide` | `MutationTarget<{ id: string }, { confirm: boolean }, unknown>` | - | answers an approval, all writes of it at once. Without it an approval has no Buttons |
| `suggestions` | `string[]` | - | questions for an empty thread, translated; the first three show |
| `repliesOf` | `(message) => string[] \| undefined` | - | short answers where the agent asked something ("Yes, both"), under the newest answer once it is written; the first four show, a press sends one as it stands, with what is in `about` and has arrived |
| `aboutOf` | `(message) => AgentAbout[] \| undefined` | - | what went along with a question, `{ id, label, icon? }`, under its text: later nobody knows any more what "it" was |
| `triggers` | `readonly ComposerTrigger[]` | - | signs that open a list in the composer: `/` for commands, `@` for records |
| `attach` | `boolean \| string` | `false` | files can go along: `files` brings them, a chip in `about` shows each. A text as in Composer |
| `unattended` | `string[]` | - | actions a plan may press without asking, from `DESIGN.md` |
| `title` | `string` | `ui.agent` | the head and the accessible name |
| `hint` | `string` | `ui.agentEmpty` | what it can be asked about, over the empty thread: "Ask about customers, orders and payments." |
| `avatar` | `string` | - | the agent's picture; a bot icon without one |
| `v-model:mode` | `chat \| guide \| drive` | `chat` | what the agent does with the next question: answers, shows where, does it |
| `v-model:about` | `readonly ComposerChip[]` | `[]` | what goes along with the next question, as chips the person can take away: the record that is open, files |

`ChatMessage`: `{ id, role: 'user' | 'agent', text, createdAt, streaming?, endedAt?, error?, stopped? }`. The text of the agent is markdown,
that of the person stays as typed. `streaming`: still being written. `endedAt`: "Worked for 9s", over the steps. `error`: why it broke off, in words.
`stopped`: the person ended it, and what stands there is not all of it: the dock says so and offers Retry.
`Message` is the row type of the application, with these fields and its own.

`AgentStep`: `{ id, label, doing?, status: 'waiting' | 'running' | 'done' | 'failed' | 'declined', detail? }`. `label` is a sentence for the
person ("Searched customers for Bar Centrale"), `doing` the same while it runs ("Searching customers for Bar Centrale"), `detail` what came of it.
Never the name of a tool, never JSON.

`AgentApproval`: `{ writes: { title, details?, danger? }[], status: 'pending' | 'approved' | 'declined', by?, decidedAt?, error? }`. `title` names the
act with its object ("Delete order SO-10300"), `details` the exact values as `{ label, value }[]`, `error` why an approved write failed.

It needs a thread and a call that writes to it, `live.conversation` and `calls.sendMessage`, which no new project has: the server of the agent
gives them ([Adding the in-app agent](../../../patterns/adding-the-in-app-agent.md)). Those two are enough to begin,
`<AgentDock :conversation="live.conversation" :send="calls.sendMessage" />`; every other prop is for something your server can do. In the
frame with most of them, an excerpt: `open` and `running` are `ref(false)`, `mode` and `about` refs, `router` is `useRouter()`, the lists are yours:

```ts
// On a phone the dock lies over what a link leads to and what a plan has made ready.
const uncover = () => { if (document.querySelector('.ui-app-shell')?.getAttribute('data-size') === 'phone') open.value = false }
const go = (path: string) => { void router.push(path); if (!running.value) uncover() }
const ran = (now: boolean, ended?: 'done' | 'stopped' | 'failed') => { running.value = now; if (ended === 'done') uncover() }
```

```vue
<AppShell title="Ostermoor Coffee" :nav="nav" :dock-collapsed="running">
  <template #actions><Button data-agent-open :aria-expanded="open" @click="open = !open">Assistant</Button></template>
  <RouterView />
  <template v-if="open" #dock>
    <AgentDock v-model:mode="mode" v-model:about="about" :conversation="live.conversation" :send="calls.sendMessage" :cancel="calls.cancelAnswer"
      :retry="calls.retryAnswer" :plan-of="(message) => message.plan" :steps-of="(message) => message.steps" :suggestions="questions"
      :approval-of="(message) => message.approval" :decide="calls.decideWrites" :unattended="unattended"
      @navigate="go" @running="ran" @close="open = false" />
  </template>
</AppShell>
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `navigate` | `path` | a plan goes to another page, or a link into the application was pressed: `router.push(path)`. When nobody listens the plan goes there by itself and the link is the browser's |
| `close` | none | the X in the head; without a listener there is none |
| `running` | `running, ended?` | a plan begins or is over, also because the dock was closed: bind the first to AppShell's `dockCollapsed`. `ended` is `'done'`, `'stopped'` or `'failed'` |
| `source` | `source, message` | a source was opened; one with an `href` goes there by itself, too. Without a listener a source that has no `href` offers no Open |
| `files` | `File[]` | picked, pasted or dropped: upload them and put a chip for each into `about` ([Composer](../Composer/Composer.md)) |
| `retryFile` | `id` | try an upload again that failed |

`focus()` is exposed: into the field, after a record was put into `about`.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `head` | none | in the head, before the plus: a [Menu](../../Menu/Menu.md) of earlier conversations. To show another one give the dock its `conversation` and its `:key` |
| `approval` | `{ message, approval }` | in place of the approval: a [DecisionCard](../DecisionCard/DecisionCard.md) of your own |
| `foot` | `{ message }` | after Copy and "Answer again" under the newest answer: a rating |

`AgentAnswer` stands on its own in a page that has a [MessageList](../MessageList/MessageList.md) and more in it than a dock. Its default slot takes what
the answer brought about beside its words, over Copy and "Answer again": a document, a chart.

## With livewire

The thread is one `useLiveList` without parameters, so the first page of that read has to hold all of it: give it a page as large as a conversation can get,
or begin a new one before that, else the newest messages are missing. Everything it shows comes as a push, the question too: the dock adds nothing by itself.

- **It thinks** while the newest message is the person's, or an answer without a word yet. That answer is no row: a line says
  "Thinking", or the step that runs, and from the third second on for how long.
- **Retry, "Answer again" and a starter question go out once**, however often they are pressed: they stay busy until the thread shows
  what came of them, or the call is refused, which is said where it was pressed. What is typed meanwhile waits for the answer. `retry` gets the id, never the text: the server clears
  `error` and writes into the same message, or puts a new one in its place.
- **Stop** stands where Send was. The server then ends the answer: `streaming` off and `stopped` on, or a short message when nothing was
  written. What is sent meanwhile waits and goes out after the answer, one after the other, but not after one that
  failed or asks for a yes: then it is sent by hand, also after a later answer. Where another conversation takes the place of this one, it goes back into the field instead.
- **Without a connection** (`reconnecting`) a question waits in the composer and goes out once when it is back.
- **An approval** changes nothing in the page: the Button stays busy until a push moves `status`. While it is pending there is no
  "Answer again".

## Keys

| Key | What |
|-----|------|
| Up | in the empty field: the last question once more, to change it |
| Left, Right, Home, End | on the edge of the dock: wider, narrower, as narrow or as wide as it may be |
| those of [Composer](../Composer/Composer.md) and [MessageList](../MessageList/MessageList.md) | in the field, in the thread |

A double click on the edge gives the width of the look back. It is kept in this browser (`ui.dockWidth`) and set as `--ui-dock-w` on
`<html>`: from 20 to 48 rem, never more than half of the window; what was kept in a larger one is cut to that.

A Button that goes with what it did hands the focus on: "Do it" to "Take over" and that to "Continue", Retry, "Answer again" and a
sentence that was sent to the field. On a touch screen it goes to the dock, so that no keyboard covers the answer.

## Motion

The question goes to the top and stays there, and the answer grows under it: nothing that is being read moves. One that is longer than
the dock goes on below, with an arrow to its end. Text that comes in lumps is written at an even pace, a quarter of a second behind at
most; its end, reduced motion and a hidden tab show all of it at once.
Steps fold like a [Disclosure](../../Disclosure/Disclosure.md) and open by themselves when one fails, unless the person closed them.

## On tablets and phones

The dock lies over the page. While a plan runs, `dockCollapsed` leaves a strip of it with the step and Take over, so that the plan
reaches the page; where the plan waits for the person it says "your turn". The composer is one line until somebody writes; a `mode` other than
`chat` stays in sight.

## Screen readers

Said once each: "Thinking", every step that begins, what waits for a yes since the last question, an earlier write that fails, and the finished answer as words, with the reason when it broke
off. Not the pushes, not the thread that was there, not the seconds. Checked in the DOM, not with a screen reader.

## Texts

`ui.agent*`, `ui.approvalBelow`, `ui.askAgent`, `ui.thinking`, `ui.showMe`, `ui.doIt`, `ui.takeOver`, `ui.stop`, `ui.stepOf`, `ui.planStopped`, `ui.tourAgain`, `ui.continue`,
`ui.retry`, `ui.done`, `ui.close`, `ui.conversation`, `ui.messageYou`, `ui.approvalNeeded`, `ui.namesMore`, `ui.applyChanges`, `ui.waiting`, `ui.running`, `ui.failed`, `ui.declined`, and those of the
pieces it uses.

## Agent

The agent's own tools in the page are `navigate`, `spotlight` and `drive`, all as a `DrivePlan` of `ui/agent/types.ts`, `{ goal, steps }`: a step is `navigate`, `spotlight`, `click`, `fill`, `keys`, `pause` or `wait`, and `drive` is only how the plan is run. It aims at `data-action`, `name`
and `data-page`. Send, Stop, Retry and Approve carry the name of their call as `data-action`; what Decline carries is said in [DecisionCard](../DecisionCard/DecisionCard.md).
The dock is `data-agent-ui`: a press in it never counts as taking over, and no plan can press its Buttons.

## Gotchas

- Put `data-agent-open` on the Button that opens the dock: the focus goes back there when it closes. The field takes the focus only
  when the dock was opened by a press, never on a page that just loaded.
- `v-if` belongs on the `<template #dock>`, not on the dock: the shell keeps a column for any slot. Closing ends a plan that runs.
- The dock lives in the shell, outside the `RouterView`: a plan that changes the page would take it away.
- What the person approves is what the server stored. Send `{ confirm }` only, and never change the writes of a message that was pushed.
- The path of a link is the whole one: under a router base strip it before `router.push`. Paths under `/api/`, other hosts and presses with a
  modifier key stay the browser's.
- On a phone the dock covers the page a link opened, and the form a plan has opened: close it then, as `uncover` does in the example. Opened again, the
  thread stands where the reader left it.
- **Copy** takes along what the numbers in the text stand for, a line for each source that is cited. What broke off is not copied.
- Where `renew` or a Menu of earlier conversations changes what the same read answers, give the dock the `conversationId`: a draft, a question that waits and the
  reader's place belong to it. A plan that runs ends with the answer it came from.
- A push must bring a new object for a message that changed; the others are not drawn again.
- When a run ends the server ends its running step, too: otherwise the line goes on turning.
- In a table the names take a second line before an amount leaves the picture; what is wider still scrolls in its place. Four columns
  fit, so ask the model for no more.
- Put the sources on the message with its first word, not with its end: until then `[1]` is text.
- The whole thread is read at once: fine for some hundred messages. Begin a new conversation with `renew`.
