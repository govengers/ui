# Loftbell, a team chat

A sample application: the chat of a firm that builds showcases, on the morning a pane arrives cracked. It
opens on Catch up, the conversations that wait for the visitor, each with the reason. Read this, then the
one file your change is about.

## Where things are

| Job | File |
|-----|------|
| The words of the data: Message, Item, Place, Decision, Reason | `types.ts`, `derive/catchup.ts` |
| Rows, nothing worked out in them | `data/`, put together in `data/seed.ts` |
| The state and the one way to change it | `state.ts`: `state`, `change()`, `reset()` |
| Everything worked out, pure functions with `state` as argument | `derive/`: `places` (new, addressed, names), `catchup` (who waits and why), `decisions` (money), `notify`, `files`, `search`, `text`, `later` |
| Every action, named like its `data-action`, answers with its inverse | `commands/`: `triage`, `write`, `decide`, `channels`, `files`, `settings`, `huddle` |
| What the colleagues answer | `script.ts` |
| Time a call takes, no connection, refusals (`?show=`) | `server.ts`: `answered()`, `mayChange()`, `useLoading()` |
| Interface words, both languages | `messages.ts`; rows as sentences: `words.ts` |
| State to icon | `marks.ts` |
| Photographs and drawings behind a file | `pictures.ts` |
| Addresses | `places.ts`: `addressOf(place, message)` |
| Frame, list of conversations, search over everything | `ChatShell.vue`, `ConversationList.vue`, `find.ts` |
| One conversation on the screen | `talk.ts`, `parts/Talk.vue` |
| Views | `views/` |

## Rules

- Nothing counted stands in a template or in the data. Ask `derive/`; `store.ts` keeps the two answers the
  frame needs all the time.
- An action goes through `useAct()`: `act(text, command)` does it, says it with Undo and puts it on Ctrl Z;
  `ask(command)` only turns a refusal into a sentence, for what stands on a card or in a form.
- A command that must not happen throws `Refused('reason')`; the sentence is `chat.refused.<reason>`.
- Money waits for the server and is not undone from a toast: the decision has its own Take back.
- Times are the office's wall clock as text ("2027-01-19T08:52:00.000"): they compare as they stand. `Date`
  is the sample's clock; what somebody else does later is planned with `clock.after`.
- Unread is worked out from how far you have read. A thread's replies count for the thread, not its channel.

## Check

`bun test demo/src/samples/chat`: the numbers of the morning, every command with its way back, the answers of
the colleagues. `testing.ts` has a clock that only the test moves.
