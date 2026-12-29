# Loftbell, a team chat

A sample application: the chat of a firm that builds showcases, on the morning a pane arrives cracked. It
opens on Catch up, the conversations that wait for the visitor, each with the reason. Read this, then the
one file your change is about; `../chat.md` says which view shows which pattern.

## Where things are

| Job | File |
|-----|------|
| The words of the data: Message, Item, Place, Decision, Reason | `types.ts`, `derive/catchup.ts` |
| Rows, nothing worked out in them | `data/`, put together in `data/seed.ts` |
| The state and the one way to change it | `state.ts`: `state`, `change()`, `reset()` |
| Everything worked out, pure functions with `state` as argument | `derive/`: `places` (new, addressed, names), `catchup` (who waits and why), `decisions` (money), `notify` (what tells you something, and when), `channels` (all of them, and where a word was said), `list` (your own order), `files`, `search`, `text`, `later`, `talks` |
| Every action, named like its `data-action`, answers with its inverse | `commands/`: `triage`, `write`, `decide`, `channels`, `files`, `settings`, `huddle` |
| What the colleagues answer | `script.ts`; who comes when, and news from outside: `day.ts`; `onArrival()` in `commands/receive.ts` tells who listens |
| Time a call takes, no connection, refusals (`?show=`) | `server.ts`: `answered()`, `mayChange()`, `useLoading()` |
| Interface words, both languages | `messages.ts`, a large view in a file of its own in `messages/`; rows as sentences: `words.ts` |
| The huddle that runs, wherever one is | `talking.ts`: `useTalking()` (start, join, leave, mute; the address of its conversation), `derive/talks.ts` (who speaks, how long, when somebody begins to work) |
| State to icon | `marks.ts` |
| What a file shows and where it can be saved from | `pictures.ts`: photographs, drawings (`drawings/`), documents set from `data/papers.ts`, the climate log as rows; the files themselves in `documents/` |
| Addresses | `places.ts`: `addressOf(place, message)` |
| Frame, list of conversations, search over everything, Ctrl F6 | `ChatShell.vue`, `ConversationList.vue` (dragged by `parts/listOrder.ts`), `find.ts`, `regions.ts` |
| What one does with a channel, the same menu wherever one stands | `parts/roomActs.ts` |
| A notice on the screen, quiet for a while | `notices.ts` (follows `derive/notify.ts`), `pause.ts` |
| What a conversation needs on the screen, without markup | `talk.ts` (messages, draft, send), `reading.ts` (where the new ones begin; read once the newest one was in sight) |
| A phone or not, and how much room a conversation has | `usePhone` of `ui/media.ts`; `room` of `Panes` says what stands beside what; `room.ts`: `useWidth`, `useNarrower`, `useCovers`; an open conversation covers the frame of a phone by `covers="opened"` of Panes |
| The guided story, by hand and as a test | `story.ts`, its sentences in `messages/story.ts` |
| Views | `views/`: `CatchUp.vue` with `catchup/` (`triage.ts`: what is open and what comes next; `lines.ts`: a row; `ItemList`, whose rows a finger pulls aside on a phone), `Conversation.vue` (channel, direct, thread beside it, else what there is to know in `about/`: `derive/about.ts` says what was settled in a channel and what somebody waits for elsewhere; on a phone the list of conversations before it, `/chats`). One route, so that a channel keeps its place while a thread comes and goes. `Files.vue` with `files/` (`FileTable`, `FileTiles` for pictures, `FileList` where a table has no room), `Search.vue` with `search/` (`looking.ts`: what is asked and what came back; `typed.ts`: "from:petra"; `rows.ts`: a result as a row). `Channels.vue` with `channels/` (`rows.ts`: the two groups, search and order in the address; `NewChannel.vue`, open at `?new=<name>`). `Notifications.vue` with `notifications/` (`rules.ts`: every change; `aloud.ts`: the settings as sentences; `WouldHave.vue`: what they would have done) |

## The shared parts

A view with a conversation in it draws one element, `parts/Talk.vue`, and hangs what differs in its slots. It stands in a pane of `Panes` that is `bare`; the way back and the X come from there:

```vue
<Talk ref="talk" :place="{ conversation: 'harbour-museum', thread: 'm7' }" :loading="useLoading()" :new-from="newFrom">
  <template #actions><!-- what can be done with this conversation --></template>
</Talk>
```

It exposes `write()` (into the field), `submit()`, `show(message)`, `toNew()` and `take(files)`. With `letters` R, T, E, L and U act on
the message under the keys. What it is made of:

| Part | What |
|------|------|
| `TalkHead.vue` | a `PaneHead`: title, place, people, "8 new" until one has been at that line; of a thread beside its channel what is still asked in it, then what it led to |
| `ThreadTitle.vue` | the name of a thread, changed where it stands |
| `Write.vue` | the field with what goes along: files, `AskDecision.vue`, send later (`PickTime.vue`, `ScheduledRows.vue`), "Post in the channel, too", Join where one only reads |
| `arrival.ts`, `letters.ts` | where one begins to read; the letters on a message |
| `Beginning.vue` | a channel in which nobody has written |
| `MessageText.vue`, `names.ts` | text with links, `@Ines` and `#drawings` made into what they name |
| `MessageExtras.vue` | below a message: files, the question, reactions, replies, what the thread still asks and then what it led to, who was named and is not there (`Strangers.vue`), pinned, put aside |
| `MessageFiles.vue`, `Question.vue`, `reactions.ts` | the three of them that decide something themselves |
| `FilesLarge.vue` | files large, one after the other, with what can be done beside them |
| `FilePicture.vue`, `FileDetails.vue` | what a file looks like, small; one file with its sender, its places, its versions |
| `fileWork.ts`, `FileDialogs.vue`, `ShareFile.vue`, `NewVersion.vue`, `UploadFiles.vue` | what is done with a file: share, renew, remove, add |
| `HuddleButton.vue`, `HuddleBar.vue`, `HuddlePane.vue` | a talk: start it at the head of a conversation; the one bar, at the foot of its pane and over every view without it; people, the file everybody looks at and notes beside the messages |
| `PickFile.vue`, `CallNote.vue` | which file to show; what a talk leaves in the conversation |
| `FirstWords.vue`, `OffHours.vue` | in a conversation with one person: before the first message, and while they do not work |
| `Excerpt.vue`, `PersonDetails.vue` | what stands beside a result: a piece of a conversation to read, a person |
| `recipients.ts`, `narrow.ts`, `SearchWithin.vue` | where something can be posted; the filters by person, place and time; the way into the search with one conversation as its filter |
| `MessageActions.vue` | react, reply, later, set as outcome, pin, copy link, edit, mark unread, delete |
| `PersonName.vue` | a name with the person behind it |
| `PlaceSign.vue`, `FoundSign.vue` | the sign of a conversation or a thread, and of a result of Ctrl K: the same wherever it is named |
| `LaterMenu.vue` | when something comes back; with a deadline, before it |
| `lift.ts` | toasts above the field; the offer of Undo makes room for a message that comes in |
| `attached.ts`, `signs.ts` | files on their way in the field; what `@` and `#` offer |

## Rules

- Nothing counted stands in a template or in the data. Ask `derive/`; `store.ts` keeps the two answers the
  frame needs all the time.
- An action goes through `useAct()`: `act(text, command)` does it, says it with Undo and puts it on Ctrl Z;
  `ask(command)` only turns a refusal into a sentence, for what stands on a card or in a form.
- A command that must not happen throws `Refused('reason')`; the sentence is `chat.refused.<reason>`.
- Money waits for the server and is not undone from a toast: the decision has its own Take back, which makes its conversation
  wait again. What would be left is compared with what the person saw, and written down with the yes (`decision.left`).
- A question for the visitor is done with its answer: until then there is no Done and no Later beyond its time, and
  after its time (`expireDue`, every minute) or once the offer has changed it cannot be approved any more. One that
  was answered cannot be deleted: what it cost would come back. An open question ends once (`end()` in `decide.ts`), so whoever asked reacts once.
- An answer counts once it has arrived. What failed or waits for the line has answered nobody, and nobody reacts to it.
- What is kept about a thread is changed with `changeThread`, field by field, so that Undo leaves what others did since.
- Times are the office's wall clock as text ("2027-01-19T08:52:00.000"): they compare as they stand. `Date`
  is the sample's clock; what somebody else does later is planned with `clock.after`.
- Unread is worked out from how far you have read. A thread's replies count for the thread, not its channel. Sending reads nothing.
- What is typed and not sent is a draft: in the field by its place, over an older message by `editId`, why one says no by `reasonId`.
- What goes out after a wait (files on their way) goes where and how it was sent: take the place and the ticks at the press.
- The files of a message are `filesOfMessage()`: what was attached, and what was shown in the talk it stands for.

## The documents

`documents/` holds what the Button Download saves: the pages of `drawings/`, printed to PDF by a browser at 100%, and a
small workbook. Is a drawing or `data/papers.ts` changed, print them again: open the file large, move its `.ui-paper` pages
alone into the body with animations off, and print each on a page of its own size, with the styles of the screen.

## Check

`bun test demo/src/samples/chat`: the numbers of the morning, every command with its way back, the answers of
the colleagues; `views/*.mounted.test.ts` use the views as a person does, with `views/hands.ts`. `testing.ts` has a clock that only the
test moves.
