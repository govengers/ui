---
name: Composer
tier: block
group: Conversation
line: Field for a message: files, @ and / lists, a draft, Send and Stop in one place
intent: [message composer, chat input, message box, prompt box, prompt input, reply box, comment box, chat textarea, send message, mention people, slash commands, attach files to a message, stop generating]
uses: [Button, changed, fileDrop, FileTile, focus, format, Icon, listbox, Markdown, Menu, place, shortcuts, submit]
livewire: false
status: ready
laws: [fittss-law, zeigarnik-effect, postels-law]
---

# Composer

One box with one focus ring: the text, what goes along with it, the tools and Send. Enter sends and Shift+Enter makes a line;
on a touch screen Enter makes the line and the Button sends. The text stays until the call was answered, so a refusal loses
nothing, and with a `draftKey`, and only with one, what was written and not sent is there again after a reload. While somebody answers, Send is Stop and a message sent meanwhile waits for its turn.

## When to use it

- Under a [MessageList](../MessageList/MessageList.md): a channel, the replies of a message, a support case.
- To ask an agent, with `answering` and `stop`.
- To change a message where it stands, with `editing`.

## Use something else when

- A long text with a preview, saved with a form: [Markdown](../Markdown/Markdown.md), its MarkdownEditor.
- A text of a few lines in a form: [Textarea](../../Textarea/Textarea.md).
- A command without a conversation: [CommandPalette](../CommandPalette/CommandPalette.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `composer.ts` | always: skim | the types of chips, messages and signs |
| `Composer.vue` | to change it | the box and the keys |
| `sending.ts` | when it sends | one call at a time, Stop, what waits |
| `signs.ts`, `files.ts`, `draft.ts` | the lists, dropped files, the draft | one file each |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Composer.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `v-model` | `string` | `''` | the text |
| `v-model:chips` | `readonly ComposerChip[]` | `[]` | what goes along with it |
| `label` | `string` | required | who reads it: "Message Morning round". Its name and what stands in the empty field |
| `send` | `(message: ComposerMessage) => unknown` | required | `{ text, chips, stamp? }`, trimmed. Give back a promise: the text goes when it is answered and stays with the reason when it rejects |
| `stamp` | `unknown` | - | what holds when Send is pressed, back as `message.stamp`: a question that waits goes out in the mode it was asked in |
| `requireText` | `boolean` | `false` | a file or a record alone is no message: Send stays quiet until there are words |
| `action` | `string` | - | the call behind `send`, as `data-action` |
| `name` | `string` | `'message'` | the field's name |
| `answering` | `boolean` | `false` | an answer is on its way |
| `stop` | `() => unknown` | - | ends it; without it there is no Stop, and a message still waits |
| `stopAction` | `string` | - | the call behind `stop` |
| `hold` | `boolean` | `false` | the answer failed, or asks something first: what waited for it is sent only by hand, also after a later answer. Read when `answering` ends; what waits for the connection goes when that is back |
| `offline` | `boolean` | `false` | there is no connection: a message is taken, waits over the field and goes out when it is back |
| `triggers` | `readonly ComposerTrigger[]` | - | the signs that open a list |
| `attach` | `boolean \| string` | `false` | files can be picked, pasted and dropped; a text is the picker's `accept`. What is pasted or dropped comes as it is: check it in `@files` |
| `formats` | `readonly Format[]` | - | Buttons that write markdown: `['bold', 'italic', 'link', 'code']` |
| `sendOptions` | `readonly ComposerSendOption[]` | - | other ways to send, behind an arrow: "Tomorrow at 08:00". A MenuItem with `send` in place of `run`: it gets the message as `send` does, and the field is emptied when it was taken. It is asked at once, also offline, and waits only for files on their way; where Stop stands there is no arrow. `run` asks something first, then calls `submit(send)` |
| `unfolded` | `boolean` | `false` | on a touch screen the tools stay while nobody writes: one of them says something that counts |
| `draftKey` | `string` | - | the conversation: keeps what was written under this key, in this browser tab. Another key is another conversation (Gotchas) |
| `editing` | `boolean` | `false` | Save and Cancel in place of Send |
| `limit` | `number` | - | the most characters; the rest is counted from nine tenths on, and what is too much is said under the field |
| `closed` | `string` | - | nobody can write here now, and why, in place of the field |
| `autofocus` | `boolean` | `false` | takes the focus when it appears, but not on a touch screen |

`ComposerChip`: `{ id, label, icon?, preview?, hint?, progress?, error?, retryable? }`.
`progress` from 0 to 1 holds the message back until the file is there; one with an `error` is not sent.
Keep a chip's `id` from the choice to the answer: one that changes is taken for a file that was taken away, and the message that waited for it is not sent.

`ComposerTrigger`: `{ sign, label, options, first?, icon? }`. `options` is a list or a function that may ask a server. An option writes
its sign and label, or `insert`, or does something with `run`. `first`: only at the start of the text. `icon`: a Button for it.

```vue
<Composer v-model:chips="files" label="Message Morning round" :send="({ text, chips }) => sendMessage({ text, files: chips.map((c) => c.id) })"
  attach draft-key="morning-round" :triggers="[{ sign: '@', label: 'People', options: people }]" @files="upload" />
```

`--ui-composer-text` is the size of the text: `--ui-text-md`, in a side panel `--ui-text-sm`.

## Events

| Event | Payload | When |
|-------|---------|------|
| `files` | `File[]` | picked, pasted or dropped: upload them and put a chip for each into `chips` |
| `retry` | `id` | try an upload again that failed and is `retryable` |
| `cancel` | none | Cancel or Escape while `editing` |
| `last` | none | Up in the empty field: change the last message |

`focus()`, `insert(text)` at the caret, `submit(send?)`, `pick()` (the file dialog) and `takeBack()` are exposed. `await submit()` answers whether `send` took the message: `false`, too, when it waits for files, for
an answer or for the connection and goes out later by itself, so never send it again on `false`. `takeBack` puts what waits back into the field, when the conversation it was meant for is replaced.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `tools` | none | after the tools in the box: a Menu that says how the agent works |
| `above` | none | over the box: what is answered |
| `below` | none | under it: "Show it in Drivers, too" |
| `closed` | none | beside the reason in `closed`: the one Button that changes it, Join or Ask for access |

## Keys

| Key | What |
|-----|------|
| Enter | sends. Not while a word is being composed (Japanese, Chinese), and a new line on a touch screen |
| Shift+Enter, Ctrl or Cmd+Enter | a new line; sends everywhere |
| Up, Down, Enter, Tab, Escape | in the open list: move, choose, close it. Enter while a server still looks waits for it: a list that comes is shown, where nothing fits the message goes out. A second Enter sends at once, a server that fails sends nothing |
| Backspace | in the empty field: takes the last chip away |
| Up | in the empty field: `last` |
| Ctrl or Cmd+B, +I | bold and italic, when they are among `formats` |

The tools are one stop of the Tab key; Left and Right walk through them.

## Texts

`ui.composer*`, `ui.send`, `ui.stop`, `ui.save`, `ui.cancel`, `ui.retryFile`, and the names of the formats from Markdown.

## With a server

Three things that end at different times: the message has arrived, the file is up, the answer is complete.

```ts
// Accepted is enough: the promise is answered and the field is empty. One that rejects keeps the words and shows its `message`.
const send = ({ text, chips }: ComposerMessage) => call('askAgent', { conversation, text, files: chips.map((chip) => chip.id) })
const stop = () => call('cancelAnswer', { conversation })

// A file is a chip from the first moment. Its id is yours, and the server files it under the same one.
async function upload(files: File[]) {
  for (const file of files) {
    const id = crypto.randomUUID()
    const change = (more: Partial<ComposerChip>) => { chips.value = chips.value.map((chip) => (chip.id === id ? { ...chip, ...more } : chip)) }
    chips.value = [...chips.value, { id, label: file.name, icon: 'file', progress: 0 }]
    await put(`/api/uploads/${id}`, file, (progress) => change({ progress })).catch((error: Error) => change({ progress: undefined, error: error.message }))
  }
}
```

The answer comes another way, over a subscription or a stream, and with it whether one is being written: `:answering="answer.running" :stop="stop"`.

## Agent

The field has the `name` and the `label`, Send and Stop are one Button with the `data-action` of the call it makes. The list is a
`listbox` the field names as controlled, with the active option.

## Gotchas

- One Composer may stay while conversations change, when each has its `draftKey` and that changes together with `send`. What waits in one never goes
  out in another. When it opens again, also in another Composer after the panel was closed, each message stands over the field as "Not sent yet" with its own
  chips and goes out by hand. A message on its way stands nowhere; refused, it comes back there with the reason. Without a key give it a `:key`.
- "Edit what waits" puts that message into the field; what was being written takes its place meanwhile.
- A file that is refused after Send was pressed stops the message and is named; the next press leaves it out. One that is taken away then takes the press back.
- Whoever is meant by a name: let `insert` write a sign the server knows (`@leyla`) and give MarkdownView the names, or put the record into `chips` with `run`.
- `answering` belongs to the server's state, not to `send`: that is answered when the question has arrived.
- For half a second after Stop turned back into Send a press sends nothing: it was meant for Stop.
- After Stop the message that waits goes out. After a failure it stays (`hold`). Several that wait keep apart: one goes out after the answer to the one before, and one
  leaves at a time.
- Pressed while a file is on its way, Send takes the words and files of that moment. What is typed on is the next message, for the next press after it;
  other words and a failed answer take the press back.
- While a list of a server still answers the letters before, Enter and Tab choose nothing; a click takes what one sees.
- Chips and stamps are not kept after a reload, only the words: a file is on its way up in this page only.
- On a phone the tools fold away while the field is empty and nobody writes. Where they have no room the `formats` stand behind one Button.
- It grows to eight lines or 40 % of the screen, then the text scrolls. The chips scroll from the fourth row on.
