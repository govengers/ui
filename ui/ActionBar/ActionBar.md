---
name: ActionBar
tier: layout
group: Actions
line: Save and Cancel of a form, in reach at the bottom while there is something to save
intent: [save bar, sticky footer, form actions, sticky bottom bar, cancel and save, unsaved changes bar, contextual save bar, approve and reject]
uses: [beyond, focus, Icon]
livewire: false
status: ready
laws: [fittss-law, law-of-common-region, zeigarnik-effect]
---

# ActionBar

The row of what one can do with a form. With a `state` it says where the form stands: it comes up from
the bottom with the first change, stays while there is something to save, says "Saved" for two seconds and
goes back to the end of the form. A form nobody touched asks for nothing.

## When to use it

- Under a form that can be longer than the screen.
- Under something to decide: approve, ask back, and far from them, reject.

## Use something else when

- The edit form of one record: [DetailForm](../blocks/DetailForm/DetailForm.md) brings the bar with
  it.
- The buttons of a dialog or a panel: the `actions` slot of [Dialog](../Dialog/Dialog.md) or
  [Sheet](../Sheet/Sheet.md).
- The actions of the whole page: [PageHeader](../PageHeader/PageHeader.md).
- Actions on selected rows: the `bulk` slot of [Table](../Table/Table.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ActionBar.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ActionBar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `state` | `clean \| dirty \| saving \| error` | none | where the form stands. `clean` stands at the end of the form, the others stay on the screen. After `saving` a `clean` shows "Saved" for two seconds. Without it the bar always stays and says nothing |
| `sticky` | `boolean` | `true` | `false`: always at the end of the form |

## Events

None: the Buttons are the page's.

## Slots

| Slot | Content |
|------|---------|
| default | the `Button`s, the one that submits last |
| `lead` | in place of the words of the state: "Step 2 of 4", "3 of 12 checked" |
| `danger` | far from the others, at the start: delete, reject |

## Keys

None of its own. A form somebody works in is saved with `Ctrl S` or `Cmd S`:
[`useShortcuts`](../shortcuts.md) with the `<form>` as its scope, and `keys="mod+s"` on the submit Button,
which shows it. [DetailForm](../blocks/DetailForm/DetailForm.md) has it already.

```vue
useShortcuts('Customer', () => [{ keys: 'mod+s', label: t('ui.save'), run: () => form.value?.requestSubmit(), inFields: true }], { scope: form })
```

`requestSubmit()` and not the `submit()` of [`useSubmit`](../submit.md): it goes the way of the Button, with what the
browser checks in the fields. The bar stays after "Saved" while the keyboard is on one of its Buttons.

## Motion

It comes up from the edge in `--ui-duration` and leaves in `--ui-duration-fast`; it gets its ground and
shadow only while the form goes on under it, and closes the edge of the screen then. Its Buttons do not
move sideways.

## Texts

`ui.unsavedChanges`, `ui.barSaving`, `ui.barSaved`, `ui.barFailed`.

## Agent

The words are a `role="status"`: a screen reader hears "Saved" without leaving the field. When the Button
with the focus goes (Discard, once there is nothing left to discard), the last Button of the bar takes it.

## Gotchas

- Put the ActionBar after the form fields in DOM order. `position: sticky` only engages with
  preceding scrollable content in the same container; a bar rendered before the fields never
  sticks.
- In `clean` make the submit Button `secondary` and leave Cancel out: there is nothing to cancel. Keep the
  submit Button enabled (D96).
- Undo after Discard stands in the bar: keep the `state` at `dirty` for as long as it is offered, and let `lead` say what was
  discarded. In `clean` the bar goes to the end of the form and takes the way back out of sight.
- `error` is for a save that did not go through. What is wrong stands at the field or in a `Banner`.
- It is as wide as the form plus `--ui-space-4` on each side, over the page's margin. In a box without
  that margin set `--ui-page-p` to what there is.
- A sticky bar stops at `--ui-sticky-bottom`: 0 outside a shell, the phone bar's height inside
  `AppShell` on phones, so the two stack instead of the ActionBar covering the tabs. A scroll box
  that is not the page (a `Sheet` body) sets the token again on itself.
- The first change brings the bar in over the lower edge: a field it would cover scrolls clear of it.
- While a sticky bar is on the page, the page's `scroll-padding-bottom` is the bar's height plus
  what it stands on, so a field focused by the browser (a refused `required`), by script
  (`DetailForm` after a refused save, `Stepper` after a step that is not right yet) or by Tab scrolls clear of it
  (WCAG 2.2 SC 2.4.11). The height is measured, also when its words take two lines. A bar in another box that
  scrolls (the body of a `Dialog`, a pane) pads that box instead.
- In a narrow place the actions share a row, and one in `danger` stands apart from them at its start. The bar's own words
  stand over them; on a wide screen, in a panel, beside them where both have room, so that Save does not move with the first change.
- The submit `Button` carries `type="submit"` and `data-action`; `ui-lint` checks the latter.
- It is not printed. A sum that belongs on paper stands in the page.
