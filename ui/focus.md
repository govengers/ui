---
name: focus
tier: primitive
group: Modules
line: Gives the keyboard focus a sensible place when the element that had it is gone
intent: [focus after delete, focus return, focus lost, focus restore, next row, removed chip, keyboard, accessibility]
uses: []
livewire: false
status: ready
laws: [flow]
---

# focus

The focus does not fall to the page when what held it goes. `rememberFocus()` is called before something goes away; its answer puts
the focus back, or on the next sensible element: what came into its place, the same control of the next row,
the row before, what holds them, the page's main part. A single file, `ui/focus.ts`; `modal`, `Popover` and `submit`
use it.

## When to use it

- A press that removes the thing it was pressed on: a chip, a row, a file, a read message, a banner.
- A step or a form that replaces the one that held the focus.
- A piece with a Retry that goes when the read succeeds: `useKeptFocus`.

## Use something else when

- A dialog or a sheet: [modal](modal.md) does it already.
- A Button that is busy: [Button](Button/Button.md) keeps its focus by itself.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `focus.ts` | to use it: skim; to change it: read | the search for the next element |

Do not load:

| Skip | Why |
|------|-----|
| `focus.test.ts` | tests are not copied and not needed to use it |

## Functions

| Function | What |
|----------|------|
| `rememberFocus(from?)` | call it before the change; `from` is the element that holds the focus unless you name another. The answer is a function: call it after the change was rendered. Where it has to look for another place it passes over text fields on a touch screen; the field that held the focus gets it back |
| `useKeptFocus(piece, to?)` | in the `setup` of the component that draws the control, for a piece that takes it away or shuts it, like Retry once the numbers have come: the focus goes to what `to` answers, else to the piece itself, and Tab goes on from there. A control that is only turned off or hidden counts as gone, and so does what `to` answers. It waits as long as the read takes |
| `useFocusHandedOn(piece, back)` | in the `setup` of a piece with a panel: when a live update takes the row it stands in while the focus is in the panel, `back`, an answer of `rememberFocus`, is called |
| `endRepeats()` | call it when a press opens or closes something and the focus moves with it: a key that is still held presses nothing where the focus is now |
| `handFocusOn(part)` | for a part that takes itself off the page: a banner, an empty list. Call it before it goes; when the focus was in it you get a function to call once it is gone, else undefined. What stands in its place or follows it takes the focus: its first control, or itself where it has none. On a touch screen it passes over text fields, so that no keyboard opens |
| `hold(element, still?)` | the focus on this very element, a heading or a box, which takes it only while it holds it: where somebody was led by an address or a list of contents. `still`: the page does not scroll to it |
| `goOnAt(element)` | where a person goes on: the first control in it, else the element itself while it holds the focus. Not a text field on a touch screen. True when the focus is there now, false when it stayed where it was |
| `unfold(element)` | opens every closed `details` around it, before something in it gets the focus: a refused field, one that is named elsewhere. Then it sends `beforematch` from the element, as the browser does for what its search found: a fold of your own that is no `details` listens for that and opens |
| `stillWaiting()` | for an answer that wants the focus, a refusal for its field: call it when the wait begins. Its answer is a function that says whether the person is still there and has typed nothing since |
| `controlsIn(element)` | the controls inside an element that a person can reach, in the order of the page: also a button, link or field the Tab key leaves out (`tabIndex` -1), but not a plain element with `tabindex="-1"` |
| `firstStop(box)` | where the focus belongs in something that opens: its first control that is not the X. Undefined where the box itself should take it: that control is out of sight, or a text field on a touch screen |

```ts
async function remove(file: File) {
  const back = rememberFocus()
  files.value = files.value.filter((other) => other !== file)
  await nextTick()
  back()
}
```

## Gotchas

- An element counts as gone when it is off the page, hidden, disabled or `inert`. What stood in a dialog that closes is not handed on: the
  dialog gives the focus back itself, to where it was opened from, and one that a key opened from nowhere to nothing.
- An element that is still there gets the focus, and is watched for 5 s: a deleted row often leaves only
  with the server's push, and the focus moves on then, also when it is turned off, hidden or inert. After the 5 s nobody watches. A press or a focus elsewhere ends that.
- Focus that already stands somewhere sensible is left there, and so is what the card of a [Spotlight](Spotlight/Spotlight.md) or
  a tour holds: the card takes it along to its next target by itself.
- "The same control" is the one with the same `data-action`, else the one in the same position: in a row with other buttons
  that is another one. It chooses by place, not by meaning. Where something else is meant (the field for the next entry),
  focus that instead.
- The page scrolls to what takes the focus where that is out of sight. What stands in a bar that stays (`position: sticky`) and
  can be seen moves nothing: the browser itself would scroll to where the bar would be without that.
