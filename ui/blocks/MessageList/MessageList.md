---
name: MessageList
tier: block
group: Conversation
line: A conversation by day and person, with new and older ones, that never jumps
intent: [chat, message list, chat log, conversation, message thread, inbox thread, support chat, comments thread, unread messages, typing indicator, chat history, chat with an agent]
uses: [Avatar, Banner, Button, EmptyState, focus, Icon, listbox, media, now, scroll, Skeleton]
livewire: false
status: ready
laws: [law-of-proximity, jakobs-law, zeigarnik-effect]
---

# MessageList

What people wrote to each other, oldest first. One name, picture and time stand for everything one person
writes within five minutes. A line says where the new ones begin, the day comes along at the top while one
scrolls, older pages load upwards. The line somebody is reading never moves by itself, whatever arrives above or
below it. It holds no messages and calls no server: it draws what it gets and says what the reader wants.

## When to use it

- A channel, a direct message, the replies under a message, a support case.
- The log of an agent, with `variant="turns"`: your words in a quiet box, the answer over the full width.

## Use something else when

- What happened to a record, with comments in between: [Activity](../Activity/Activity.md).
- News from many places for one person: [NotificationInbox](../NotificationInbox/NotificationInbox.md).
- The panel of the in-app agent, finished and wired: [AgentDock](../AgentDock/AgentDock.md).
- The field under it: [Composer](../Composer/Composer.md). A call in it: [CallBar](../CallBar/CallBar.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `rows.ts` | always: skim | the types, days and groups |
| `MessageList.vue`, `MessageRow.vue` | to change it | the list, one message |
| `MessageDays.vue`, `MessageRows.vue`, `context.ts`, `said.ts` | to change it: skim | the days, the memoised rows, what the rows hear from the list, what is read out |
| `reading.ts` | the place of the reader | what keeps the line, the way to the end |
| `walk.ts` | the keys | one stop of the Tab key, arrows, actions |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `MessageList.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `messages` | `readonly ListMessage[]` | required | oldest first; the type of a message is kept in the slots |
| `authorOf` | `(from: string) => MessageAuthor` | required | `{ name, avatar?, kind?, icon? }` of a `from`; `kind: 'agent'` has a square sign with its `icon` |
| `label` | `string` | required | the name of the conversation for assistive technology |
| `me` | `string` | - | the reader's own `from`: their messages lead to the end and are not counted as new |
| `variant` | `'rows' \| 'turns'` | `'rows'` | `rows`: everybody alike, with picture and name. `turns`: two who talk; a question goes to the top and its answer grows under it, also out of the list: it is read from its first line, and an arrow leads to its end |
| `newFrom` | `string` | - | the first message that is new to the reader; where it begins a day one line says both, on a phone for today and yesterday. Keep it while they read, take it away with `read` |
| `typing` | `readonly string[]` | - | the names of those who write right now |
| `older` | `'more' \| 'loading' \| 'failed'` | - | whether there are earlier ones; without it the list has its start |
| `loading` | `boolean` | `false` | placeholders while there are no messages |
| `error` | `string` | - | why nothing could be read; what is there stays under it |
| `marked` | `string` | - | the message that is meant: its thread is open, a search led here |
| `opening` | `string` | - | the first message of a thread: an answer of the same person does not continue it |
| `placeKey` | `string` | - | the conversation: closed and opened again, or after another one, it stands where the reader left it, as long as nothing came since. Change it together with `messages`; without it give the list a `:key` per conversation |
| `waits` | `string` | - | what waits for the reader at the end, in place of "Jump to latest" on the way down: "Needs your answer" |
| `groupMinutes` | `number` | `5` | how long one name and time stand for what follows |
| `v-model:current` | `string` | - | the message the keys are on, for shortcuts of the page |

`ListMessage` (`rows.ts`): `id`, `from`, `at` (ISO), `text`, `state?` (`sending`, `waiting` for a connection, `failed`),
`error?` (why, as a sentence), `editedAt?`, `deletedAt?`, `streaming?` (its text still grows), `broken?` (it broke off: what replaces it under the same `id` is read out, too). A row of yours that has them fits as it is.

```vue
<MessageList :messages="messages" :author-of="(id) => people[id]" me="ines" label="Morning round" :older="older" @older="page()" @retry="send" @leave="composer?.focus()">
  <template #text="{ message }"><MarkdownView :source="message.text" /></template>
</MessageList>
```

It fills the height of its place and scrolls inside: give it a column with a height.

| CSS variable | Default | What |
|--------------|---------|------|
| `--ui-messages-p` | by its width | the room at both sides |
| `--ui-messages-text` | `--ui-text-md` | the size of the text; a side panel takes `--ui-text-sm` |

## Events

| Event | Payload | When |
|-------|---------|------|
| `older` | none | one screen before the first message, once per page, or by hand after a failure |
| `reload` | none | Try again beside `error` |
| `read` | none | Mark read, on the line of the new ones |
| `seen` | `id` | the end of the list has stood in front of the reader for a second, on the screen and in a window that is visible: mark the newest one read at the server. One that is still written (`streaming`) counts once it is whole |
| `retry` | `id` | Send again under a refused message: send it with the same `id` |
| `recall` | `id` | Edit under a refused message: back into the composer. The Button is there only when the page listens |
| `leave` | none | Escape on a message: the focus belongs to the composer |

`toEnd()`, `show(id, focus = true)` (the focus on it, scrolled to when it is out of sight, and tinted for a moment; false when it is not loaded; with `focus` off for somebody who still walks through a list beside it) and `focus()` are exposed.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `author` | `{ author, message }` | the name at the head of a group, for a profile behind it: a button or link in it reaches over the picture, too |
| `text` | `{ message }` | the message: a MarkdownView. When it draws more than words, `data-spoken` on what is to be read when the message arrives |
| `extras` | `{ message }` | under the text: reactions, files, "4 replies". Also under a deleted one, whose replies stay: leave out what can no longer be done there |
| `actions` | `{ message }` | while the message is under the pointer or the keys, or was opened with its Button for a finger: small ghost Buttons above its upper corner, in `turns` beside your own, where a side pane has room for one. With a message that is longer than the list they stay at the edge of the list |
| `start` | none | above the first message once everything is loaded: what this conversation is |
| `empty` | none | in place of the sentence when nobody wrote yet |
| `end` | none | after the last message, and the next stop of the Tab key after it: answers to choose from |

## Keys

| Key | What |
|-----|------|
| Tab | into the list, onto the message the keys were on, else the first new one (`newFrom`), else the newest; again through what is in it, then through `end`, then past the list |
| Up, Down, Home, End | from message to message |
| Escape | from a button of a message to the message, from there `leave` |

On a device with a touch screen every message has a Button at the end of its first line that shows its actions and puts them away; one for which the slot `actions` has nothing has none. The text itself is not pressed: it can be marked and read in peace.

## Motion

One message that arrives where the reader is looking fades in and rises by a line's edge; several at once stand there. The
list goes along with it, also with one's own, and with an answer that grows, never upwards and never by a jump; only more than a screen at once is no way
anybody could follow. `show()` glides to its message in `--ui-duration` over up to a screen; beyond it, and where a link leads right after the opening, the list stands there at once. The message is tinted for a moment, and what comes to lie
under a pointer that rests gets neither ground nor actions until the pointer moves. What the reader presses there and that gets shorter, a question that is answered, gives way under itself: the room stays below it until the next message comes or the reader goes up. The way back to the end
leads there at once; it stands on a line of its own under the messages, more than a screen above the end, in `turns` and while there are new ones (`newFrom`) as soon as more than a line is out of sight. That line goes with the press: it fades over the end of the list, which has its room already. With reduced motion everything stands at once; the tint stays.

## Texts

`ui.message*` (`messageToday`, `messageYou`, `messageActions`, `messageEdited`, `messageDeleted`, `messageWaits`, `messageNotSent`, `messageRetry`,
`messageRecall`, `messageTyping`), `ui.messages*` (`messagesNew`, `messagesRead`, `messagesEmpty`, `messagesOlderFailed`), `ui.messageTable`, `ui.jumpToLatest`,
`ui.retry`, `ui.actions`.

## Agent

A `role="log"` with the name of the conversation; every message an article "name, time" with `data-message="<id>"`
and `data-state`. What arrives is said once by a polite region of its own, a growing answer when it is whole, more
than three together as a number, a table of more than three rows as "A table with 12 rows". A conversation that is opened is not read out; the first words in one that stood there empty are.

## Gotchas

- Keep the `id` from the moment a message is written until the server has answered. A new one makes it a new
  message: it is drawn, counted and said again.
- Rows are memoised: a row is drawn again when its message is another object, not when something in it was changed
  in place. A slot that reads other state of the page works; one that reads a variable of a `v-for` around
  the list does not.
- It draws every message it gets. Measured in Chromium with a development build: 1,000 messages are on the screen
  after 199 ms (224 ms with MarkdownView), one more takes 7.5 ms, a row of 100 takes 29 ms. Load pages of 50 and let
  the reader ask for more; past some thousand cut the far end off.
- Measured: with 20 messages arriving under the reader the line moves by 0 px, with 20 older ones above by 0.5 px,
  while a message above it grows by 0 px. The browser's own `overflow-anchor` is off, because Safari has none.
- Mark read, Send again and Delete go with what they did; the message they stood at has the focus then.
- On paper Mark read is not there.
- A Composer that changes a message in the slot `text` goes with Save and with Cancel: put the focus into the one below
  the list then, or the next words are typed into nothing.
- Delete stands right beside Edit: give it a way back. Keep the message as it was and put Undo into `extras`, which is drawn
  under a deleted one, too.
- Put nothing around it that scrolls. The focus ring and the actions reach over its rows, not over its edges.
