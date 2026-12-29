---
name: shortcuts
tier: primitive
group: Modules
line: Every key of the app in one registry: silent in fields and under dialogs, listed behind the question mark
intent: [keyboard shortcut, hotkey, key binding, sequence, ctrl enter, vim keys, j k navigation, single key, wcag 2.1.4, command key]
uses: [modal]
livewire: false
status: ready
laws: [jakobs-law, paradox-of-the-active-user]
---

# shortcuts

`useShortcuts(group, list)` gives a component its keys for as long as it is on the page. One listener
decides what a press means here and now, on every keyboard layout. The same list fills
[ShortcutSheet](ShortcutSheet/ShortcutSheet.md), so what is shown is what works. A file,
`ui/shortcuts.ts`, that asks [modal](modal.md) which dialog is on top.

## When to use it

- A page people work in for hours: next and previous, approve, search, go to.
- The main action of a form or a pane: Ctrl or Cmd and Enter.

## Use something else when

- The keys inside a widget (arrows in a menu, in tabs, in a list): the piece has them already, and
  [listbox](listbox.md) gives them to a new one.
- Closing a dialog with Escape: [modal](modal.md).
- Taking something back: [undo](undo.md) brings its keys along.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `shortcuts.ts` | to use it: skim; to change it: read | the notation as types, the order of what wins |

Do not load:

| Skip | Why |
|------|-----|
| `shortcuts.demo.vue`, `shortcuts.test.ts` | demo and tests are not copied and not needed to use it |

## useShortcuts

`useShortcuts(group, list, { scope?, overModals?, listed?, within? })`: `group` is the heading in the overview: name the place where the keys work,
because the overview says no more about a `scope`. `list` is an array or a function that gives one. `scope` is a template ref: the keys work only while the focus is inside it.
`overModals` keeps them alive under an open dialog, for what is not about the page behind it. `listed: false`
keeps them out of the overview: the same keys with a wider `scope`, which stand there already.
`within` is an element in the dialog the component opens, where its keys have to work while that is open; while there is no
such element nothing answers.

| Field | What |
|-------|------|
| `keys` | one notation, or several that do the same |
| `label` | what it does: "Approve" |
| `run(event)` | the same function the button calls. Without it the entry only stands in the overview: for keys the piece with the focus answers itself, like Space that lifts a card |
| `when` | while it is false this one does not answer; the key goes on to a wider part of the page that has a use for it (Escape unticks, then closes), else to the browser |
| `repeat` | runs on while the key is held: going down a list |
| `inFields` | works while somebody types; only for keys that write nothing |

```ts
useShortcuts(() => t('approvals.title'), () => [
  { keys: ['j', 'arrowdown'], label: t('approvals.next'), run: next, repeat: true },
  { keys: 'a', label: t('approvals.approve'), run: approve, when: waits.value },
  { keys: 'mod+enter', label: t('approvals.send'), run: () => void submit(), when: !busy.value, inFields: true }, // useSubmit: once, and says why not
  { keys: 'g i', label: t('nav.inbox'), run: () => router.push('/inbox') },
], { scope: list })
```

## The notation

- Small letters: `'j'`, `'7'`, `'?'`, `'enter'`, `'arrowup'`, `'f2'`.
- With others, in this order: `'mod+z'`, `'mod+shift+z'`, `'ctrl+y'`, `'alt+arrowup'`, `'shift+j'`. `mod` is
  Cmd on a Mac and Ctrl elsewhere.
- Two letters after each other, within a second: `'g i'`.
- A sign is named by what comes out: `'?'`, never `'shift+/'`. Wrong notation, keys the browser keeps for
  itself (`mod` or `ctrl` with N, Q, T or W, also with Shift: tabs and windows) and a letter with `inFields` do not compile. Others
  that browsers use, `'mod+l'` or `'mod+p'`, are yours to leave alone.

## When a key does nothing

- In a field, unless `inFields`; while an input method composes; when a piece on the page used it already.
- Under an open modal, except for what is registered by a component inside it, with a `scope`
  inside it, or with `overModals`. In a dialog that is closed or on its way out nothing answers, and nothing of it is listed;
  the same where the element of its `scope` is not on the page, and in a part that is `inert`, like the pane a phone does not show.
  A component whose root is the `<dialog>` itself is the exception, for its key may be the one that opens it: keys that belong
  inside get a `scope` there.
- A letter or digit alone, while the focus is in a panel over the page (`popover`, the notifications) and the component is
  neither in it nor around it: A approves what lies behind the panel, and nobody reads that then.
- Enter and Space on a focused button or link, arrows on radios and sliders, letters in a menu or a list of
  choices (a `scope` on that list or around it wins, unless the list is in a panel that opened over it).
- Letters, digits and signs on their own, also with Shift and in pairs, while the person has turned them off. Those with Ctrl,
  Cmd or Alt, arrows, Enter and F keys stay.

Where two answer to one key, the inner `scope` wins, then the one that came later. The overview shows both. A pair is finished only
by the component it was begun in.

## More functions

| Name | What |
|------|------|
| `singleKeys` | a writable ref: letters and signs on their own, on or off, kept in this browser |
| `ariaKeys(keys)` | for `aria-keyshortcuts` on the control that does the same; undefined while such keys are turned off, and for a pair, which it cannot say: [Kbd](Kbd/Kbd.md) with `hint` is read then |
| `shortcuts` | all groups as they are now |
| `worksNow(keys)`, `keyName(key, t)`, `pressesOf(keys)` | for pieces that draw keys, as [Kbd](Kbd/Kbd.md) does |

## Gotchas

- Mount [ShortcutSheet](ShortcutSheet/ShortcutSheet.md) once in the app: it holds the switch WCAG 2.1.4 asks for.
- The list of keys belongs to the page: two applications in one document (two `createApp`) share it, and each hears the keys of both.
- Every shortcut has a button that does the same: a key alone is found by nobody.
- Nothing waits for what `run` answers: a call goes through [useSubmit](submit.md) or `change` of [undo](undo.md), which show a
  refusal. Two quick presses are two; only a held key is one.
- What is hidden with `v-show` or by a class still answers. Two editors on one page: `scope`, or `when`.
- Do not give a letter a meaning of its own and in a pair: with `'g'` there is no `'g i'`.
- Greek, Russian and other layouts work by the place of the key. A sign that a layout does not have is not
  replaced: give such a shortcut a second notation, `['mod+]', 'mod+arrowright']`.
- What a key does a hundred times a day (next, approve, a palette) has no motion. A dialog that it opens now and then may have its own.
