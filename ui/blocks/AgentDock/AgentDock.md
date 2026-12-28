---
name: AgentDock
tier: block
group: Agents
line: Chat with the app's agent, its steps and approvals, and guided plans
intent: [chatbot, assistant, streaming reply, tool calls, human in the loop, agent dock, chat panel, in-app agent, ask the assistant, guide mode, drive mode, take over, stop the answer, agent steps, what is the agent doing, approve, confirm a write, starter questions, empty chat]
uses: [AgentCursor, Spotlight, Avatar, Banner, Button, DecisionCard, Icon, Markdown, Skeleton, Textarea, agent, format]
livewire: true
status: ready
laws: [cognitive-bias, paradox-of-the-active-user]
---

# AgentDock

The in-app agent's panel for the AppShell's `dock` slot (D25, D26): the conversation, a composer,
and a mode switch (Chat, Guide, Drive). An agent message can show the steps it took and ask the user
to approve its writes; one with a plan says what it will do and gets "Show me", which walks it with
the Spotlight while the user clicks, and "Do it", which runs it with the AgentCursor while the user
watches. A Take over button stops a running plan. The log follows a streamed answer only
while the reader is at its bottom (D98), and with a `cancel` call Stop replaces Send while the agent
answers.

## When to use it

- The application has an agent on the server: people ask, follow its steps and approve what it
  writes.
- In the shell's `dock` slot, so that it stays while the page changes.
- The whole set-up, page and server:
  [Adding the in-app agent](../../../patterns/adding-the-in-app-agent.md).

## Use something else when

- Pointing at one control: [Spotlight](../../Spotlight/Spotlight.md).
- Running a plan without a chat: [AgentCursor](../../AgentCursor/AgentCursor.md).
- Jumping to a record or an action by name: [CommandPalette](../CommandPalette/CommandPalette.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `AgentDock.vue`, `AgentMessage.vue`, `dock.ts` | to use it: skim; to change it: read | the behaviour; one row of the thread |
| `AgentSteps.vue`, `steps.ts`, `plans.ts` | to show steps, or to change how a plan runs | the step list and its type; guide, drive and their progress |
| `AgentApproval.vue`, `approval.ts` | when the agent asks before it writes | the approval card and its type |
| `follow.ts`, `composer.ts`, `announce.ts` | to change the log's scrolling, the composer or what a screen reader hears | the follow wiring; Send, Stop, Retry, the suggestions and their focus; the one live region |
| the cards of `AgentCursor`, `Spotlight`, `Avatar`, `Banner`, `Button`, `Icon`, `Markdown`, `Skeleton`, `Textarea`, `agent`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `AgentDock.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

Copy: `Markdown` brings `marked` and `dompurify` (D66); the dock needs only its `MarkdownView.vue` and
`markdown.ts`.


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `conversation` | `LiveTarget<never, ListResponse<Message>>` | required | the thread, e.g. `live.conversation`; read without parameters, shown oldest first |
| `send` | `MutationTarget<NoParameters, { text, mode }, unknown>` | required | e.g. `calls.sendMessage` |
| `cancel` | `MutationTarget<NoParameters, undefined, unknown>` | none | stops the answer being written, e.g. `calls.cancelAnswer`; while the agent answers, Stop replaces Send. Without it the composer never shows Stop |
| `retry` | `MutationTarget<{ id }, undefined, unknown>` | none | runs a failed answer again, e.g. `calls.retryAnswer`, with the message's id; Retry shows on the newest message only, and never without this call |
| `planOf` | `(message) => DrivePlan \| undefined` | none | the plan attached to an agent message |
| `stepsOf` | `(message) => AgentStep[] \| undefined` | none | what the agent did or is doing for a message (below) |
| `approvalOf` | `(message) => AgentApproval \| undefined` | none | the writes a message waits for or waited for (below) |
| `decide` | `MutationTarget<{ id }, { confirm: boolean }, unknown>` | none | answers an approval, e.g. `calls.decideWrites`, with the message's id; one answer covers all writes of the message. Without it an approval has no buttons |
| `suggestions` | `string[]` | none | questions to start with, translated by the page; the first three show while the thread is empty |
| `mode` | `chat \| guide \| drive` | `chat` | `v-model:mode`; sent with every message; Guide shows only "Show me", Drive only "Do it" |
| `unattended` | `string[]` | none | passed to `AgentCursor` (D27, D52) |
| `title` | `string` | `ui.agent` | header and accessible name |
| `avatar` | `string` | none | the agent's picture; a bot icon without one |

`ChatMessage` (`dock.ts`): `{ id, role: 'user' | 'agent', text, createdAt, streaming?,
error? }`; `streaming` is true while the agent still writes that message, `error` says in words for the
user why the run failed (`''` is none). `Message` is the app's own row type, any type
with these fields; `planOf`, `stepsOf` and `approvalOf` get it whole.

`AgentStep` (`steps.ts`): `{ id, label, status: 'waiting' | 'running' | 'done' | 'failed' | 'declined',
detail? }`. `label` is a sentence the server writes for the user (`Searched customers for "Initech"`),
`detail` what came of it or why it failed (`3 found`); never a tool name or JSON.

`AgentApproval` (`approval.ts`): `{ writes: { title, details?: { label, value }[], danger? }[], status:
'pending' | 'approved' | 'declined', by?, decidedAt?, error? }`. `title` is an imperative with its object
(`Delete order 1042`), `details` the exact values that will be written, `error` why an approved write
failed.

## Slots

None.

## Events

| Event | Payload | When |
|-------|---------|------|
| `navigate` | `path` | a plan moves to another page, or the user pressed a link into the app in an answer: call `router.push(path)` |
| `close` | none | the close button |
| `running` | `boolean` | `true` when a guide or drive plan starts, `false` when it ends, stops or fails, or the dock closes: bind it to AppShell's `dockCollapsed` |

## With livewire

```vue
<AppShell title="Acme" :nav="nav" :dock-collapsed="running">
  <RouterView />
  <template v-if="dockOpen" #dock>
    <AgentDock v-model:mode="mode" :conversation="live.conversation" :send="calls.sendMessage" :suggestions="questions"
      :cancel="calls.cancelAnswer" :retry="calls.retryAnswer" :plan-of="message => message.plan" :steps-of="message => message.steps"
      :approval-of="message => message.approval" :decide="calls.decideWrites" :unattended="design.unattended"
      @navigate="router.push($event)" @running="running = $event" @close="dockOpen = false" />
  </template>
</AppShell>
```

The thread is one `useLiveList`; the agent's reply arrives as a push (streamed tokens as further
pushes, D26), so the dock never inserts its own messages. "Thinking" shows while the newest
message is the user's or an answer that streams and has no text yet (it has no bubble until then).
A message with an `error` shows it under whatever was written and counts as over; the server ends
`streaming` with it.
Retry sends the message's id, never the user's text, which would add a second question: the server
clears `error` and streams into the same message or adds a new one. The agent is answering while it is
thinking or its newest message has `streaming: true` and no `error`; with a `cancel` call the composer's button is then Stop (`type="button"`, icon
`square`, `ui.stop`), which calls `cancel`, and the form, the button and Enter send nothing: the
draft stays and the composer stays editable. An accepted cancel keeps Stop busy until the answer
ends. A failed read shows one danger Banner with Retry; a
failed send or a refused cancel keeps the draft and shows the field error (`fields.text`) or the
message.

Agent text is markdown (`MarkdownView`: raw HTML shows as text, images only from the page's own
origin, D66, D70); a user's text shows as typed. A plain press on a same-origin link emits
`navigate` with path, query and hash. The browser keeps a press with a modifier key or another
button, links to another origin (they open a new tab), `download` links and paths under `/api/`.

An empty thread shows one line (`ui.agentEmpty`) and the `suggestions` as buttons. A press sends the
question as it stands, in the current mode, and the button stays busy until the thread has a message or
the send is refused, so it goes out once; a draft in the composer stays, and the focus goes to the
composer, since the buttons go with the first message. They carry no `data-action`: Send does.

Steps stand in one `<details>` above the text, closed: its line names the running step, which stands
in for "Thinking", and afterwards says how many steps there were and how many failed. It opens by
itself when a step turns failed while the dock shows it, unless the user pressed it before. The
accessor may build the list from whatever the row has; every push is a new list, matched by `id`. When
a run ends or is cancelled the server ends its running step too, else the line keeps spinning.

A plan says the same way what "Do it" will do: its goal and its steps that have a `say`, waiting; while
the cursor runs they turn running and done, and the one a missing target broke turns failed. A step
without a `say` counts to the spoken one before it.

An approval is a [DecisionCard](../DecisionCard/DecisionCard.md): each write with its values, wrapped and
never cut, one that is `danger` says beside its title that it cannot be undone, and the Button names the
act ("Delete order 1042", "Apply 2 changes"). The dock changes nothing by itself: an accepted answer stays
busy until a push moves `status`, a refused one shows its message and leaves the approval pending.
Afterwards one line says who approved it and when, or that it was declined. The card takes no focus when
it appears; after a press the focus goes to that line. There is no key for either answer, no countdown and no "always allow".

## Agent

The dock is the client side of the agent: the server runs aikido inside the app's Go server
(D26) and answers on the conversation resource. Its client-side tools are `navigate` (the dock
emits it), `spotlight` (guide plans, `Spotlight`) and `drive` (drive plans, `AgentCursor`), all
in the `DrivePlan` format of `ui/agent/types.ts` targeting `data-action`, `name` and `data-page`
(D23, D48). The composer's button carries the call's name as `data-action`: the send call's
(`sendMessage`) or, while Stop shows, the cancel call's (`cancelAnswer`). Approve carries the decide
call's name; Decline is the same call and carries none, so the name points at one control. The dock's root is
`data-agent-ui`, so pressing its controls never counts as the user taking over.

## Messages

`ui.agent`, `ui.chat`, `ui.guide`, `ui.drive`, `ui.showMe`, `ui.doIt`, `ui.stop`, `ui.takeOver`,
`ui.askAgent`, `ui.send`, `ui.thinking`, `ui.jumpToLatest`, `ui.next`, `ui.done`, `ui.close`,
`ui.retry`, `ui.agentEmpty`, `ui.agentSteps`, `ui.agentStepsFailed`, `ui.waiting`, `ui.running`, `ui.done`, `ui.failed`,
`ui.applyChanges`, `ui.cannotUndo`, those of DecisionCard, `ui.approvalNeeded` (said, not
shown), `ui.planFailed` (a drive plan hit a missing target).

## Screen readers

The log is `role="log"` with `aria-live="off"`: a streamed answer would else be read push by push. One
visually hidden polite region under it says `ui.thinking` when the agent starts, each new running step,
each finished answer once, as the text the markdown renders to, with the reason of a failed run, and
each request for approval by the titles of its writes. The thread that is there when the dock opens,
or comes back after a failed read, is not said. Checked in the DOM only,
not with a screen reader.

## Gotchas

- What the user approves is what the server stored: send `{ confirm }` only, never the values, and never
  change the writes of a message once it was pushed; a changed request is a new message
  (`patterns/adding-the-in-app-agent.md`).
- A link's path is the full one: under a router base (`createWebHistory('/app/')`) strip the base in
  the `navigate` handler before `router.push`.
- On tablets and phones the dock covers the page a link opened: close the dock in the `navigate`
  handler there, or the user sees nothing happen.
- Every push renders the whole message again, so a text selection or the focus on a link inside a
  message is lost while it streams.
- `AppShell` shows the dock column whenever the `dock` slot exists: put the `v-if` on the
  `<template #dock>`, not on the dock. Closing the dock unmounts it and stops a running plan.
- The dock must live in the shell, outside the `RouterView`: a plan that navigates unmounts
  whatever the route renders.
- Enter sends, Shift+Enter is a new line, Enter while an IME composes does nothing, and Enter while
  Stop shows sends nothing and keeps the draft. What the user types while a message is on its way stays.
- The log scrolls to new text only while the reader is within about one line of its bottom; a
  reader who scrolled up stays where they are and gets "Jump to latest" floating over the log's
  bottom edge (the log keeps its height), which scrolls down and puts focus on the log. The log is
  a tab stop named `ui.conversation` (not the dock's heading, which names the region around it),
  so the arrow keys scroll it. Any scroll up, even 1 px,
  stops the following at once; scrolling back down to the bottom resumes it. When the log's box
  changes size (the dock, the window, a draft over several lines) a `ResizeObserver` keeps a
  following reader at the bottom and leaves a reader who scrolled up where they are. A message the
  user sends always scrolls. The log reads only the count, the thinking state, the newest message's text,
  error and steps and the newest approval, so an edit further up never moves it.
- When the answer ends, Stop turns back into Send, which a blank draft disables. Focus on the
  button then, or focus lost after Stop was pressed, moves to the composer's field instead of
  dropping to the page. A press on the button within `switchGuard` (500 ms, `dock.ts`) of the end
  sends nothing: the second click of a double click on Stop, or a press meant for Stop as the
  answer ends by itself, would else send the draft.
- After a cancel the server ends the answer: it clears `streaming` on the partial message, or,
  when nothing was written yet, adds an agent message (a short "Stopped."). While the newest message
  is the user's the agent counts as thinking, so without that message Stop stays.
- The whole thread is one list read without a limit: fine for an assistant thread, not for a
  chat history of thousands (that wants cursor pages, see `patterns/showing-live-data.md`).
- On tablets and phones the shell's dock covers the page. Bind `running` to AppShell's
  `dockCollapsed`: while a plan runs the dock shrinks to a bottom strip with its header (title,
  Take over), and the plan reaches the page. Without the binding the dock hides the targets.
