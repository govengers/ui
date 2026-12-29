---
name: ReactionBar
tier: primitive
group: Conversation
line: Marks and short words under a message, with who and how many
intent: [emoji reactions, reactions, reaction picker, like button, thumbs up, upvote, quick vote, acknowledge]
uses: [Button, Icon, Popover, Tooltip, focus, listbox]
livewire: false
status: ready
laws: [jakobs-law, cognitive-load]
---

# ReactionBar

What people say to a message without writing one: each mark once, with how many and who. The reader's own is
pressed, a press takes it back. Behind the marks a button opens eight more, each with its word, and a field for one
of up to 16 characters. The marks are line icons with a word each (Agree, On it, Done, Looking, Thanks, Question, Well done, No):
they take the ink of every look and say what they mean at work, which an emoji does not.

## When to use it

- Under a message, a comment, a notice: people agree, take something on, say thanks.
- A vote with few answers, with `marks` of your own.
- `ReactionPicker` alone where nothing stands yet: in the actions of a message.

## Use something else when

- One of a few has to be chosen, and only one: [RadioGroup](../RadioGroup/RadioGroup.md).
- Somebody has to approve something: [DecisionCard](../blocks/DecisionCard/DecisionCard.md).
- The message itself: [MessageList](../blocks/MessageList/MessageList.md), whose `extras` slot takes this bar.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `reactions.ts` | to add a mark or bring your own: skim | the types and the eight marks |
| `ReactionBar.vue`, `ReactionPicker.vue` | to change it: read | the bar; the button with the marks on offer |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ReactionBar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

`ReactionBar`:

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `reactions` | `readonly Reaction[]` | required | `{ mark, names, mine? }`, in the order they came. `mark` is the `value` of a mark or somebody's word, `names` are the others, `mine` the reader. One that nobody holds is not shown; without any the bar is not there |
| `marks` | `readonly ReactionMark[]` | the eight | `{ value, label, icon? }`, labels translated by the page |
| `words` | `boolean` | `true` | a word of one's own may be written |
| `readonly` | `boolean` | `false` | nothing can be set any more, an archived conversation: the marks without a box, one button that says who they were |
| `action` | `string` | none | the call behind `toggle`, as `data-action` |

`ReactionPicker` has `marks`, `words`, `action` as above and:

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `chosen` | `readonly string[]` | none | what the reader has set already: shown as pressed |

## Events

| Event | Payload | When |
|-------|---------|------|
| `toggle` | `mark: string` | set it, or take it back when it is the reader's |

`ReactionPicker` says the same with `pick`; its second value is `true` for a word that was typed and is no mark on offer.

## Slots

| Slot | Scope | For |
|------|-------|-----|
| `mark` | `{ mark }` | draws a mark another way: an emoji, a picture. Both parts have it; in the picker the word stays beside it |

`ReactionPicker` also has a slot `trigger` with `{ toggle, expanded }` for another button: put `v-bind="expanded"` on it, and `head` for what stands over the marks. It exposes `open()`, for a key such as R on a message, `putBack(word)` for a word that was refused, and `busy` while it is open or holds a word.

## Keys

| Keys | What |
|------|------|
| `Tab` | through the marks, then the button behind them |
| Arrows, `Home`, `End` | through the marks on offer, up and down by rows of two |
| A letter, on a mark on offer | begins a word of one's own |
| `Escape` | closes the marks on offer |

## Motion

The reader's own mark lands with a small spring, once. Somebody else's changes the number and nothing else: a bar that
moves with every push would pull the eye out of the text.

## Agent

Each mark is a button with `aria-pressed` and a name such as "Agree, 3: Leyla Sandkamp, Bo Li, and you", from nine on the first seven and "12 more". With `action`
they carry it; the word goes into the field `reactionWord`.

## Texts

`ui.reactions`, `ui.reactionAdd`, `ui.reactionWord`, `ui.reactionAddWord`, `ui.reactionYou` and one per mark:
`ui.reactionAgree`, `ui.reactionOnIt`, `ui.reactionDone`, `ui.reactionLooking`, `ui.reactionThanks`, `ui.reactionQuestion`,
`ui.reactionWellDone`, `ui.reactionNo`.

## Gotchas

- One bar per message: where the same place shows another record (a detail pane), give it the record as `:key`, or a word that is being written goes along.
- The bar changes nothing itself: change `reactions` at once in `toggle`, and put it back when the call is refused.
- On a touch screen a mark is 32 px high to look at and 44 px to hit.
- The names stand in a tooltip, of nine or more the first seven; where a finger may press, or when there are more, first in the panel of the button behind the marks.
- A word that was set at once and is taken out of `reactions` again without a press was refused: it stands in the field again.
- A word that is the name of a mark sets that mark, in whatever case; one that is set already stays as it is.
- On paper the marks stand alone, without the button behind them.
- One's own mark that nobody shares goes with the press; the focus goes to the next one.
