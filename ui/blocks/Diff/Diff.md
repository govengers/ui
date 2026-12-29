---
name: Diff
tier: block
group: Records
line: Compares two versions: text, code or fields
intent: [diff, compare versions, compare documents, what changed, redline, version history, side by side, field changes, contract changes, code review]
uses: [Button, EmptyState, Icon, SegmentedControl, Skeleton, shortcuts]
livewire: false
status: ready
laws: [law-of-proximity, cognitive-load, doherty-threshold]
---

# Diff

Two versions of a text and what is different between them: whole paragraphs that came or went, and the
words that changed inside the others. Where there is room the versions stand beside each other with a
list of the changes; where that has no room the way to the next change stays at the lower
edge, under the thumb, with the name of the change and what it comes to, and a narrow place shows one text. `DiffFields` does the same for a record: the old value, the new one, what it comes to.

## When to use it

- Somebody has to say yes to a new version: a contract, a policy, instructions for an agent.
- A review of code or settings, line by line, with comments (`kind="lines"`).
- Two records that should agree and do not: an invoice and its order (`DiffFields`).

## Use something else when

- The question is who did what and when: [Activity](../Activity/Activity.md).
- An agent asks before it changes something: [DecisionCard](../DecisionCard/DecisionCard.md); `DiffFields` stands in it.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the parts, the ids, the states |
| `diff.ts` | the texts come in a form of their own | `rowsOf`, `changesOf` and `diffWords` work without a page |
| `Diff.vue` | the head or the list changes | layout, steps, folds |

| Do not load | Why |
|-------------|-----|
| `DiffLine.vue`, `DiffWords.vue`, `DiffList.vue`, `DiffSteps.vue`, `diff.css` | parts of it |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `before` | `string \| DiffBlock[] \| null` | required | the older version; `null` when it has no text |
| `after` | `string \| DiffBlock[] \| null` | required | the newer one |
| `kind` | `'text' \| 'lines'` | `text` | paragraphs, or lines with numbers and signs |
| `title` | `string` | - | what is compared |
| `beforeLabel` | `string` | "Before" | "Version 3, signed 18.02.2025" |
| `afterLabel` | `string` | "After" | |
| `context` | `number` | all for a text, `3` for lines | how many unchanged rows stay beside a change; the rest folds |
| `list` | `boolean` | by room | the list of changes: a text with more than one change, from 960 px of its own box, beside one text from 864 px. Of many changes it scrolls, and the steps stay under it |
| `pageKeys` | `boolean` | `false` | the keys work on the whole page |
| `tools` | `boolean` | `true` | the way from change to change and the choice between two sides and one text; off where several files stand under each other: the page then has one choice for all of them and binds `layout` |
| `commentable` | `boolean` | `false` | every row offers a comment, on hover or by Tab; under a finger, which has no hover, only the rows that changed, or a button would stand beside every line |
| `paper` | `boolean` | `false` | printed pages: each version on a white sheet, in both themes, as [PageViewer](../PageViewer/PageViewer.md) shows them, the labels in sight over them. They lie on the ground of the page, not in a Card. `--ui-font-diff` on the Diff is the typeface they are printed in |
| `loading` | `boolean` | `false` | |
| `error` | `string` | - | why it did not load, in words |
| `v-model:layout` | `'split' \| 'unified'` | `split` | what the person chose; under 640 px it is always one text |
| `v-model:seen` | `string[]` | `[]` | the ids of the changes that were looked at, for 0.6 s at least and with some of it in sight: who only passes one, or has scrolled past it, has not seen it. An id is made of the part and its words, or, without ids, of its place in the older text and its words: a clause that gets another wording has not been seen, nor one that came in and now stands behind another; one that stays has, also after a reload if the page keeps the list. Each has a tick in the list, but the one that is looked at now, which has its ground; how many they are stands under it where the place, "2 of 5", does not say so. The same edit in another place is another change |
| `v-model:part` | `string` | - | the part that is looked at, by the `id` of its `DiffBlock`: bind it to the address, and the way back or a link stands at the same change. Set from outside it goes there; with other versions it is empty again |

`DiffBlock`: `id`, `text`, `title` (the name in the list, "2 Rent"), `heading`, `note` (what the change
comes to, under its name in the list: "+736.00 a month"). Give both versions of a
clause the same `id`: it then stays one row, however much was rewritten. Without ids rows are found by
their words.

`DiffFields` takes `fields` (`key`, `label`, `before`, `after`, `change`, `tone`), `beforeLabel`, `afterLabel`
and `label`. Values come formatted. Equal fields are one line that opens, also when all of them are equal. The two
values have no colour: which side is right, and whether a difference is bad, is the page's to say, in the words
of `change` ("2 fewer") and with a `tone` for them (`danger`, `warning`, `success`). A field with a `change` differs,
also where both values are rounded to the same; a `tone` alone says so, too. Two empty values (none, blank) are the same. For another record give it a `key`, so that it starts closed.

## Events

| Event | Payload | When |
|-------|---------|------|
| `comment` | `DiffRow` | the comment button of a row. Open the field in `under` and focus it in `nextTick`: all that stands there with it then comes into sight, clear of the bar of a narrow comparison |
| `retry` | - | after an error |

## Slots

| Slot | Scope | Content |
|------|-------|---------|
| `under` | `{ row }` | under a row: what was said about it, the box for an answer |
| `actions` | - | in the head after the title |
| `beforeLabel`, `afterLabel` | `{ narrow }` | over a side, in place of its label: a [ValuePicker](../../ValuePicker/ValuePicker.md) for another version. They stay when nothing changed and while it loads; with `narrow` both share one line |
| `same` | - | the sentence when nothing changed: "The file differs, its text does not" |

## Exposes

`show(index)` and `step(1 | -1)` go to a change, `show()` to the one that is looked at once more, else to the first
that nobody has looked at; `current()` answers the one that is looked at, `readable()` whether some of it can be read where the page
stands now, `unseen()` those nobody has looked at yet, for the question before a yes. While it loads or has failed nothing can be gone to.
`quoteOf(change)` of `diff.ts` makes a quote of it, its name and the old and the new words, for the reason of a "Send back".

## Keys

| Key | Does |
|-----|------|
| `N`, `P` | next, previous change; around the ends |
| `1`, `2` | side by side, one text |
| `Up`, `Down` in the list | the change above, below |

They work while the focus is inside, or on the whole page with `pageKeys`, and never in a field.

## Motion

Going to a change brings it to the middle of the screen in `--ui-motion`; with reduced motion it stands there at once. One that can be read
where it is does not move the page. The frame around it fades in. Nothing else moves.

## Agent

The list, the steps and the folds are buttons with names, a fold with `aria-expanded`; a removed text is a `<del>`, a new one an
`<ins>`, each with its word in front ("Removed:", "Added:"). A paragraph that came or went as a whole is no list of
marks but one block with a ground and that word in front of its first line. `data-change` on a change is its place in
the list, counted from 0.

## Texts

`ui.diffSteps`, `ui.diffPrevious`, `ui.diffNext`, `ui.diffShow`, `ui.diffChanges`, `ui.positionOf`, `ui.diffSeen`,
`ui.diffWasSeen`, `ui.diffLayout`, `ui.diffSplit`, `ui.diffUnified`, `ui.diffBefore`, `ui.diffAfter`,
`ui.diffRemoved`, `ui.diffAdded`, `ui.diffReworded`, `ui.diffNotYet`, `ui.diffGone`, `ui.diffLine`,
`ui.diffLinesAdded`, `ui.diffLinesRemoved`, `ui.diffFoldLines`, `ui.diffFold`, `ui.diffComment`,
`ui.diffCommentLine`, `ui.diffCommentOld`, `ui.diffSame`, `ui.diffSameHint`, `ui.diffNoText`, `ui.diffNoTextHint`,
`ui.diffFailed`, `ui.retry`, `ui.diffField`, `ui.diffChange`, `ui.diffEmpty`, `ui.diffFieldsSame`,
`ui.diffFieldsAll`, `ui.diffHideSame`, `ui.diffNoFields`.

## Gotchas

- It compares in the browser: 1,000 lines are there in 0.3 s, 3,000 with 1,000 changes in 0.9 s
  (measured, with everything drawn). Where more than 3,000 lines lie between the first change and the last, lines that
  are there once in both versions are found first and only what is between them is compared; a stretch of more than
  3,000 without one such line counts as rewritten.
- By lines a line break at the very end counts only where one of the two versions has it: an empty line that came or went.
- Printed, the list of the changes comes first, and the texts have the whole width under it.
- A scan or a picture has no text: pass `null`, and show both pages beside each other.
- Japanese, Chinese and Thai are compared letter by letter, all others word by word.
- The texts are plain. For Markdown compare the source, or its paragraphs as blocks.
- `seen` is only what the piece knows: that somebody was taken there and stayed for a moment, not what they think of it. A page that wants
  every change read before a yes asks `unseen()`; a yes or no to each single change is not part of this piece.
