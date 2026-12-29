---
name: Button
tier: primitive
group: Actions
line: Button in five variants, also as a link, a toggle or an icon alone, with busy, done and its key
intent: [submit, call to action, icon button, busy button, button, action, primary action, link button, loading button, toggle button, success tick, disabled reason, button with shortcut]
uses: [Icon, Kbd, shortcuts, Tooltip]
livewire: false
status: ready
laws: [aesthetic-usability-effect, cognitive-load, doherty-threshold, fittss-law, hicks-law, law-of-similarity, occams-razor, von-restorff-effect]
---

# Button

The one button. Five variants, three sizes, each as high as the field of that size. It turns into a
mark while it works and into a tick when it went through, and keeps its width and the focus. With
`to` or `href` it is a link, with `aria-pressed` a toggle, without words an icon with a tooltip.

## When to use it

- A press makes something happen, or leads to another page (`to`, `href`).
- `primary` once per view, `secondary` and `ghost` for the rest. What destroys is `danger-quiet` where it
  stands on the page and `danger` where it is confirmed, in the Dialog.
- Something is on or off and applies to what stands beside it: `aria-pressed`.

## Use something else when

- One action and its variants: [SplitButton](../SplitButton/SplitButton.md).
- Several actions behind one trigger: [Menu](../Menu/Menu.md).
- Copying a value: [CopyButton](../CopyButton/CopyButton.md).
- A setting that applies at once: [Switch](../Switch/Switch.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Button.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Icon`, `Kbd`, `Tooltip` | when their props show up here | what the composed pieces do |
| [`shortcuts`](../shortcuts.md) | with `keys` | the notation, and what listens to them |
| [`submit`](../submit.md) | when the press sends something | `loading`, `done` and the error come from there |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Button.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `variant` | `primary \| secondary \| ghost \| danger \| danger-quiet` | `secondary` | one `primary` per view |
| `size` | `sm \| md \| lg` | `md` | `--ui-control-h-sm`, `--ui-control-h`, `--ui-control-h-lg`, like the fields |
| `type` | `button \| submit \| reset` | `button` | only on the `<button>` form |
| `loading` | `boolean` | `false` | it runs: `busy` of `useSubmit`. Keeps the focus and the width, ignores every press |
| `done` | `boolean` | `false` | it went through: `done` of `useSubmit`, true for 1.5 s. A tick in the place of the content; a press works |
| `disabled` | `boolean` | `false` | native `disabled` on a `<button>`, `aria-disabled` on a link, with a `reason` and while it holds the focus; `loading` wins while both are set |
| `reason` | `string` | none | why it is disabled, one sentence: its description and its tooltip, which a press shows as well, by a finger too; the Button stays in the tab order |
| `block` | `boolean` | `false` | full width; a long label takes a second line, a word longer than the place breaks |
| `label` | `string` | none | required for an icon-only button: its accessible name, shown as a tooltip on hover and keyboard focus |
| `keys` | `Keys` | none | the shortcut that does the same (`mod+enter`), behind the words or in the tooltip of an icon, and as `aria-keyshortcuts`; a pair (`g i`), which that cannot say, as the description. It listens to nothing: that is `useShortcuts` |
| `ariaDescribedby` | `string` | none | `aria-describedby`: the id of a line of the page about it, like the total beside Approve; a `reason` is read behind it, not in its place |
| `to` | `RouteLocationRaw` | none | renders a `RouterLink` |
| `href` | `string` | none | renders an `<a>` |

Every other attribute goes to the button: `data-action`, `aria-pressed`, `target`.

```vue
<Button type="submit" variant="primary" data-action="createSupplier" :loading="busy" :done="done">Create supplier</Button>
<Button variant="ghost" label="Bold" keys="mod+b" :aria-pressed="bold" @click="bold = !bold"><template #icon><Icon name="letter-b" /></template></Button>
```

## Slots

| Slot | Content |
|------|---------|
| default | the label: a verb and its object |
| `icon` | an `Icon` before the label, or alone |
| `trailing` | an `Icon` after it: `external-link`, a `chevron-down` that opens something |

## Custom properties

What a surrounding may set on an ancestor; nothing else of Button's look is meant to be changed
from outside.

| Property | Default | Notes |
|----------|---------|-------|
| `--ui-button-word`, `--ui-button-word-hover` | `--ui-ink-2`, `--ui-ink` | the words of a ghost Button, at rest and touched. A look may write them like a link; an icon alone keeps the ink |
| `--ui-button-ghost-ink` | `--ui-button-word` | the ghost variant's text and icon at rest, for a ground that is not a surface (AppShell's top bar sets `--ui-on-chrome`); hover keeps `--ui-ink` on `--ui-surface-2`, a press on `--ui-surface-3`; a panel inside that ground (a popover, a dialog) resets it with `initial` (D102) |

## Keys

| Keys | What |
|------|------|
| `Enter`, `Space` | press; `Enter` on a link |

## Motion

- Press: the colour one step past hover (`--ui-primary-active`, `--ui-danger-fill-active`, `--ui-surface-3`) and the
  words 1px down, both in the first frame. The box keeps its place. Enter shows no press: it clicks on key down.
- A secondary or ghost Button whose menu or panel is open (`aria-haspopup` and `aria-expanded`, which `Popover` and
  `Menu` hand to their trigger) stays held down: in a list of equal rows one sees whose menu it is.
- Loading: nothing for `--ui-loading-delay`, then content and turning ring change over in
  `--ui-duration-fast`. Where nothing moves (reduced motion) three dots stand there instead of a ring.
- Done: the ring gives way to the tick, which grows in; without a ring before it the tick comes at once.
- Back at rest: the mark fades while the content comes back, both in `--ui-duration-fast`, so the box is never empty.

## Texts

`ui.done`, the name of the tick.

## Loading

The content stays where it is and stays the accessible name, so the width never changes and nothing moves
between a press and its release. It turns invisible by opacity, which Windows contrast themes (forced
colours) keep; a transparent colour they would override. While loading, every press on the Button is
swallowed: a second press, a double click, a held key, a middle or modified click on a link, a scripted
`click()` and Enter in a field of its form (the browser submits a form by clicking its first submit
button). Screen readers announce it busy and dimmed, and it keeps its place in the tab order.

Script can still get past it: two `click()` calls in one task both pass (the prop arrives with
the next render), a dispatched click that is not cancelable still submits the form, Enter submits
through an enabled submit button that comes earlier in the same form, and `requestSubmit()` passes
no button at all. `useSubmit` runs once all the same. A loading or disabled link keeps its `href`, so the
context menu still opens it.

When `loading` ends with `disabled` set, or `disabled` turns on, while the Button has the focus,
it is held: disabled in every way but focus (`aria-disabled`, the disabled look, no press, no
submit through it) until the focus leaves, then natively disabled. Its focus ring stays at full
strength: the fill, border and content dim, not the element (a focused disabled link too). A blur
from a window switch keeps it held; `disabled` turning false ends it. The hold ends with a blur
event: where the browser sends none, as when the focused Button is taken out of the page and put
back (a KeepAlive), it stays a dimmed, guarded tab stop until it is visited and left once. A
Button disabled without the focus is natively disabled at once.

## Agent

Every button that mutates data carries `data-action="<livewire call name>"` (D23); the attribute
falls through to the root element. Navigation buttons use `to`, which the driver follows by href.
A loading Button carries `aria-busy="true"` and `data-state="loading"`, and a press on it does
nothing: a driver that has to press it again waits until both are gone. `data-state="done"` says that the
call went through; for that moment its name is "Save Done". A held Button and one with a reason are
`aria-disabled="true"` without the `disabled` attribute: a driver or test that asks whether a
Button is available reads `aria-disabled` (or the accessibility tree), not `disabled`; the reason is its
description.

## Gotchas

- An icon-only button without `label` has no accessible name; `ui-lint` fails it (UL-013). Touch
  shows no label, so the icon must be clear on its own.
- A `reason` shows when somebody asks, by hover, focus or a press. What everybody has to know before that stands on the page.
- In a contrast theme `primary` and `danger` are filled with the theme's own ink, the others have a line; what is off has the
  theme's colour for it (`GrayText`) at full strength, with a `reason` as well.
- A held Enter presses once. Hold and repeat is for a control of its own (NumberField).
- The tick is for the eyes: a name that changes is not read out. Where nothing else on the page says that it went
  through, put the outcome into a line with `role="status"`.
- `label` on a button with text replaces the text as its name and shows no tooltip.
- A submit is not disabled because a field is wrong: pressing it is how somebody finds out what is
  missing ([submit](../submit.md)). `reason` is for what no field of the page can change.
- `aria-pressed` needs a name that is true on and off: "Bold", not "Make bold" and then "Undo bold". It belongs on a secondary or
  ghost Button: `primary` looks the same on and off, and the two of danger lose their red.
- `done` is not for a press that leads to another page or closes its dialog: there the result shows itself.
- A Button the page removes or replaces when the action ends (another state's buttons) loses the
  focus: `useSubmit` and `rememberFocus` ([focus](../focus.md)) move it to its neighbour.
- One line, and it does not shrink in a row: what stands beside it gives way. For a long label in a narrow
  place take `block`, which wraps.
