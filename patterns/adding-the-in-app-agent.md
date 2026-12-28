---
name: Adding the in-app agent
tier: pattern
line: Giving an application its own agent, on the page and on the server
intent: [assistant, chatbot, guide mode, drive mode, in-app agent, show me how, automation, app map]
uses: [AgentDock, Spotlight, AgentCursor, Tour, AppShell]
livewire: true
status: ready
---

# Adding the in-app agent

Every page is ready for an agent from the start: its actions, fields and names are there to be read. This guide adds the
agent itself: chat that knows the app, guide that shows where to click, drive that clicks on the user's behalf, background that
runs server side.

## In the project

A project made with `node copy.mjs start <look>` has all that is named here. Another app writes the list of rule 6 where its rules stand, and for step 3
takes `scripts/app-map.ts` and the script `app-map` out of a project started in an empty folder; it needs `export const routes` in `src/router.ts`.

1. Every page root has `data-page`, every mutating control `data-action` equal to the livewire
   call, every field `name` (D23). This is the whole DOM contract. `ui-lint` finds a page without `data-page` and a submit or danger Button
   without `data-action`; whether a name is that of the call it does not know.
2. Each page folder has an `actions.ts` with `export const actions: AgentAction[]` (D48), and the page binds them with
   `useAgentAction(action, run)` while mounted.
3. `bun run app-map` writes `src/app-map.json` from the route meta and the `actions.ts`
   files; the server embeds it and hands it to the agent as its tool vocabulary.
4. The shell renders `AgentDock` in the `dock` slot: the block on the [AgentDock card](../ui/blocks/AgentDock/AgentDock.md) has every binding. `conversation`
   and `send` are the chat. Only with `plan-of` can somebody choose "Show me" (`Tour` leads through the plan) and "Do it" (`AgentCursor`
   carries it out); `@navigate` goes to the router, `@running` to `dock-collapsed` of the shell, `unattended` is the list of rule 6. The Button that opens it has `data-agent-open`, so that closing gives the focus back.
   `about` holds the record that is open as a chip: "Put them on hold" then has somebody it means.
5. The shell passes `suggestions` for the current route: one question per intent of the page (its
   meta), written and translated like any string of the page, at most three, first one that shows the
   agent can point ("Where do I filter by status?"). No wish that changes data: a press sends it at
   once.
6. `DESIGN.md` lists the actions whose submit may run unattended in drive mode (D27); every
   other press on a mutating button pauses, and the person presses it. Only a press asks: filling a field never does. A switch or a field
   that saves as soon as it changes gets a `pause` step in the plan, not a `fill`.

## On the server

The agent runs in the app's Go server on `govengers/aikido`; its tools are the livewire calls
(background mode) plus the client-side `navigate`, `spotlight` and `drive` events it attaches to
its messages as a `DrivePlan`. Streamed tokens are pushes on the conversation resource (D26).
The answer is markdown. Tell the model in its system prompt to cite a record as an ordinary link to
its page (`[Order 1042](/orders/1042)`, the paths of `app-map.json`): the dock turns a press on it
into its `navigate` event. Tell it to skip headings; a chat answer needs none.

Show what the agent does as steps on the message (`stepsOf`, D110), written by the server as sentences:
aikido's `EventToolCall` adds a running step (`doing`: "Searching customers", `label`: "Searched customers"), `EventToolResult` ends the one with the same call id as
done or failed with a short detail, and a `todo_write` result replaces the list. Keep a table from tool
name to sentence ("Searched customers for {query}") next to the tools; a tool without an entry shows no
step rather than its name and arguments. `EventError` sets the message's `error`, `EventEnd` clears
`streaming`, sets `endedAt` and ends whatever step still runs.

An answer that rests on documents or records names them (`sourcesOf`): the model writes `[1]` behind the sentence, the message carries
the sources in that order, each with the passage the model was given, word for word. Tell it in the system prompt to cite only
what a tool returned, and drop a number on the server that names no source.

Drive mode pauses on every mutating button; in background mode the same write has no button, so the
server is where it can wait. Recommended: a tool that writes does not run its call but stores it, and
the message asks for approval (`approvalOf`, `decide`, D111); the actions `DESIGN.md` lists as unattended
are the exception and run at once. The project decides this and writes it into `DESIGN.md`. When it
waits:

- Do not block the tool handler on the person: an aikido run ends after 10 minutes by default. Store
  the calls with their arguments, push the message with `status: 'pending'` and end the run.
- Build titles and values from the stored arguments, not from the model's prose, and never change them
  once pushed; a changed request is a new message.
- On `{ confirm: true }` check the permission of the user who answers again, then run the stored
  arguments, never values from the browser, exactly once: move `pending` to `approved` in one
  conditional update and run only when it changed a row. A second answer gets `conflict`.
- Push `by` and `decidedAt`, and `error` when the write failed; then start a new run that tells the
  agent the outcome, if it has more to do.

The plan of an answer is never hand-written: the agent derives it from `app-map.json` and the page intents
(D28). A tour that does not depend on a question, the first use of a page, may be a constant plan beside that
page, run by [Tour](../ui/blocks/Tour/Tour.md); its targets are the same action and field names. No
check compares them: after an action or a field was renamed, run every tour that goes there.
