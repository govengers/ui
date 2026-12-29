---
name: undo
tier: primitive
group: Modules
line: A history of what people did, taken back from a toast or with Ctrl or Cmd and Z, a bulk change in one step
intent: [undo, redo, take back, ctrl z, history, inverse, bulk undo, revert, restore, undo toast]
uses: [Toast, changed, focus, modal, shortcuts, submit]
livewire: false
status: ready
laws: [flow, postels-law, peak-end-rule]
---

# undo

What can be reversed happens at once, without a question, and can be taken back. A change brings its way back
along: `change({ text, do, undo })`. The last one is offered in one toast for ten seconds; the keys reach all of
them, one press per change, and do them again; it keeps the last fifty. A single file, `ui/undo.ts`.

## When to use it

- Archive, move, assign, approve, rename, file: everything the server can also do the other way round.
- The same for forty rows at once.

## Use something else when

- What nobody can take back (destroy, send, pay): a [Dialog](Dialog/Dialog.md) that names it.
- News without a way back: [Toast](Toast/Toast.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `undo.ts` | to use it: skim; to change it: read | the order of things, and what a failure does |

Do not load:

| Skip | Why |
|------|-----|
| `undo.demo.vue`, `undo.test.ts` | demo and tests are not copied and not needed to use it |

## Set up

`provideUndo()` once, in the setup of the application's root: one history for everything below, and its keys.
`useUndo()` everywhere else. The toast needs the [Toast](Toast/Toast.md) host in the frame.

## A change

| Field | What |
|-------|------|
| `text` | what happened, as the toast says it: "6 receipts archived". Where only the answer knows it, a getter that is empty until then; a failure then says its reason alone. It is read again after each `do` and `undo`, so `undo` can shorten it to what was taken back |
| `undone` | what the toast says once it was taken back: "6 receipts restored". Without it the change is quoted: Undone: "6 receipts archived" |
| `link` | `{ text, to }`: words of `text` that lead to what was changed when it has left the screen, as the folder it was filed in |
| `failed` | what it says when it was refused: "6 receipts could not be archived". Without it: Not done: "6 receipts archived". The reason stands below |
| `do` | does it; runs again when it is done again. Has to throw or reject when it was refused: a client that answers `{ ok: false }` is one that went through |
| `undo` | takes it back; its argument is what `do` answered: a new id, the rows as they were. Rejects like `do` |
| `over` | optional, true once it can no longer be taken back because the thing has moved on: the confirmed order was paid meanwhile. Its offer goes, and the keys pass over it |
| `onFailure` | `toast` (default): says what was not done and why, with another try where that helps. `throw`: hands it on, inside [`useSubmit`](submit.md) |

```ts
const { change } = useUndo()

const archive = (receipt: Receipt) => change({
  text: t('receipts.archived', { name: receipt.shop }),
  undone: t('receipts.restored', { name: receipt.shop }),
  failed: t('receipts.notArchived', { name: receipt.shop }),
  do: () => archiveReceipt(receipt.id),
  undo: () => restoreReceipt(receipt.id),
})
const archiveAll = (receipts: Receipt[]) => change({
  text: t('receipts.archivedMany', receipts.length),
  ...together(receipts, (receipt) => archiveReceipt(receipt.id), (receipt) => restoreReceipt(receipt.id)),
})
```

Best the server gives the way back itself: the call answers a token, `{ undo }`, and `undo: ({ undo }) => call(calls.undo, {}, { undo })` hands it
back. It alone knows what the call did on the side and what somebody else has changed since; the opposite call with the old value
writes over that. The server in the browser answers one for every call ([Working without a backend](../patterns/working-without-a-backend.md)).

`change` answers true when it went through: what follows (opening the next one) comes after it, not inside `do`:
`if (await archive(receipt)) openNext()`.
`together(items, act, takeBack)` makes one step of many calls: all happen or none, and after `clear()` no further call goes out. When one is refused, the others are taken
back. When that fails as well, the toast says "Only 3 of 6 done" with the reason, its Undo takes those three back, and `change`
answers false, or rejects with `onFailure: 'throw'`; what stands is in the history either way. Taken back it is over: Redo would do
all six. On the way back one that is refused does not hold up the others: "Only 5 of 6 undone".
`act` gets a key as its second argument: give it to the call as its idempotency key. A call without an answer may have
arrived all the same, and Retry sends it with the same one: the server answers what it had done, and it can be taken back.

## The history

| Name | What |
|------|------|
| `undo()`, `redo()` | what the keys do: for buttons in a top bar |
| `undoable`, `redoable` | the text of the next step (under a dialog of what was done in it), or undefined: disables the button and completes its name, `t('ui.undoOf', { change })` |
| `clear()` | forgets everything: what came before can no longer be taken back. Call it when another person signs in, and after what nobody can take back (rows destroyed for good): an older step could ask for one of them |

## Keys

- Ctrl or Cmd and Z takes back; with Shift, or Ctrl and Y, does again. In a field with text the browser takes back what was typed;
  in an empty one that the person did not empty, and in a Select, there is nothing of that, and the keys mean the application.
- A press means the last change by the time it was pressed, not by the time the server answered, and not one that came after it. Undo in a toast means the
  change that toast names.
- Under an open dialog only what was done in it since it opened. A toast that is still there offers its own change all the same.

## When the way back fails

- No answer: the step stays, a toast of its own says so and offers another try. It stands until it was read, whatever goes through after it.
- Refused: the server would say the same again. The step is gone, the toast says why, the one before it is next.

## Gotchas

- Mind what `do` and `undo` hold on to: they may run after the page they came from is gone. Ids and calls, no
  template refs, no `emit`.
- A new change ends what could be done again, not what was asked for again before it was through.
- Presses are worked off one after the other; one that comes while a change is still on its way takes that one back, and the
  button in a toast takes back what its toast names, whatever was begun since. When the
  server refuses that change the press is used up: the change before it stays.
- The pressed button often leaves with its row: the focus goes on to the next one ([focus](focus.md)).
- The history is this page's, of this person, and ends with a reload. A record's own history is the server's.
