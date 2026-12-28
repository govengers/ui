---
name: Tooltip
tier: primitive
group: Overlays
line: One plain sentence beside its trigger, on hover and focus
intent: [hover hint, help text, tooltip, hint, help on hover, show the name of an icon button, describe a button, hover text, teach a shortcut, show a cut name]
uses: [focus, Kbd, place, shortcuts]
livewire: false
status: ready
laws: [paradox-of-the-active-user, law-of-proximity]
---

# Tooltip

One plain sentence next to its trigger: after a short delay when a mouse or pen hovers it, at once
on keyboard focus. Shown by focus it stays until blur or Escape; shown by hover it stays while the
pointer is on the trigger or the panel and leaves shortly after the pointer left both. The first one
waits, its neighbours follow at once. Any press on the trigger, by pointer or by key, hides it, but for the arrow key that goes to a radio. It
wraps one element, or sits inside its trigger. Touch shows nothing (but for `press="show"`), so a
tooltip is never the only place of a fact.

## When to use it

- A short addition that nobody misses on a touch screen, where it never shows.
- The name of an icon-only control; an icon-only `Button` shows its `label` without your help.
- The shortcut of a control that stands on the page (`keys`).
- The whole of a name that is cut (`v-if="cut"`, below).

## Use something else when

- Help for a field: the `hint` of [Field](../Field/Field.md).
- A link, a button or more than one sentence: [Popover](../Popover/Popover.md).
- Who or what a name is: [HoverCard](../HoverCard/HoverCard.md).
- Something everyone has to read: [Banner](../Banner/Banner.md), or text on the page.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Tooltip.vue`, `tooltip.ts` | to use it: skim; to change it: read | the behaviour, the times |
| `CutTip.vue` | for a list or a table of your own whose rows cut their texts | one Tooltip for all rows: `root`, and selectors for a `row`, the `cell` it hangs at and its `text` |
| `ui/place.ts`, `ui/focus.ts` | only when changing where the panel goes or whom it describes | copy them too |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Tooltip.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `text` | `string` | required | one plain sentence; no markup, no links |
| `kind` | `description \| label` | `description` | `description`: while the panel shows, its id joins the trigger's `aria-describedby`. `label`: the trigger names itself (`aria-label` or text) and the panel is `aria-hidden` |
| `placement` | `auto \| bottom \| top \| end` | `auto` | as Popover's; `end` puts it beside the trigger at the inline end, centred on it (a rail), or at the inline start where only that has room, and below or above it where neither has |
| `keys` | `Keys` | none | the shortcut that does the same as the trigger, in the notation of [shortcuts](../shortcuts.md) (`mod+b`), drawn after the text; gone where there is no keyboard. It only shows the keys: `useShortcuts` listens, and the trigger carries `aria-keyshortcuts` |
| `press` | `hide \| show` | `hide` | what a press on the trigger does. `show` for a trigger whose press does nothing else, as a Button that is disabled with a `reason`: the press is the question, so it shows the answer at once: with a mouse until the pointer leaves, by a finger or a key until a press elsewhere |

## Slots

| Slot | Content |
|------|---------|
| default | one element, the trigger (the wrapper form); a `display: contents` element (a `Popover`) is looked through to its first element. Optional: without it the element the Tooltip sits in is the trigger (the inside form) |

```vue
<Tooltip text="Exports the rows that match the filters as a CSV file.">
  <Button>Export</Button>
</Tooltip>

<button type="button" aria-label="Bold"><Icon name="letter-b" /><Tooltip text="Bold" keys="mod+b" kind="label" /></button>
```

A name that is cut says the whole of itself, and one that is not says nothing twice. `useCut` is in
[fit](../fit.md); the text is in the page as a whole, so assistive technology reads it anyway.

```vue
<button type="button"><span ref="name" class="one-line">{{ file }}</span><Tooltip v-if="cut" :text="file" kind="label" /></button>
```

## Timing

`tooltip.ts` exports `tooltipDelay` (500 ms before a hovered tooltip shows), `tooltipGrace`
(100 ms a tooltip survives after the pointer left trigger and panel, for a way out on the
diagonal) and `tooltipWarm` (300 ms after a tooltip in which the next one shows without waiting, so
a toolbar is read in one move). The gap between trigger and panel belongs to the panel, so a pointer of any speed
reaches it. After a pointer press on the trigger, hover shows nothing until the pointer left it, and a trigger that
scrolls or comes to light under a pointer at rest asks for nothing.
While the trigger's own menu or popover is open (`aria-haspopup` with `aria-expanded="true"`, which
Popover's `expanded` binds) nothing shows, so no tooltip lies over the open panel.
Escape sends it away for as long as the pointer rests on the trigger.
Focus that comes back after Escape, Enter or the space bar, when a menu or a dialog closed, shows
nothing: the person has just used that button. The next Tab shows it.
Only one tooltip shows at a time: the one that shows hides the one before.

## Motion

The first one grows from its trigger in `--ui-duration-fast` (`.ui-panel` of `ui/motion.css`) and
leaves as fast. Shown by key, or beside one that was just read, it stands at once.

## Agent

A tooltip is never a target. The driver finds the trigger by its own name: an icon-only `Button`
keeps its `label` (D23, UL-013). The panel exists only while it shows.

## Gotchas

- A name that is cut needs a way without a pointer: let it wrap on touch screens (`@media (pointer: coarse)`), or show it
  whole where it leads.
- Never put what the user needs into a tooltip: touch shows nothing and the panel exists only
  while shown (NN/g, "Tooltip Guidelines"). A field's help is Field's `hint`, always visible.
- No interactive content: the panel is plain text and the pointer passes over it on the way out.
  A link or a button belongs in a `Popover`.
- An icon-only Button keeps `label`: the label names the button, the tooltip only shows it. A Tooltip around one shows instead
  of the Button's own: begin its text with the name.
- Wrapper form: the slot's first element is the trigger. Around a piece whose root is a box
  (`CopyButton`, `Input`), `aria-describedby` goes to the one control in it. Around a text field it shows
  on every focus, a click included, because a text field always matches `:focus-visible`: a
  field's help is Field's `hint`.
- `class`, `id` and `data-*` on `<Tooltip>` land on its root, which has no box: put them on the
  trigger.
- Inside form: the Tooltip is a direct child of the trigger element, so it is for a piece that
  renders it in its own template (an icon-only button, a rail link). Put into a piece's slot it
  sits in the piece's inner element and keyboard focus never reaches it. The panel there is hidden
  from assistive technology, so its text never joins the trigger's name; `description` still
  reaches the trigger through `aria-describedby`.
- A disabled control takes no focus, so a tooltip around it reaches a mouse only. A [Button](../Button/Button.md) that is off says
  why with its own `reason`: it keeps its place for the Tab key, and a press shows the sentence, a finger's too. Beside any other
  control the reason stands as text.
- It is `popover="manual"`: showing it closes no open Menu or Popover. Escape hides it and cancels
  the key's default, so a modal dialog or a popover under it stays for the next Escape; a piece
  that handles Escape in script still gets the key and can read `defaultPrevented`.
- A modal `Dialog` or `Sheet` focuses its first control while it opens; that focus shows no
  tooltip, so one Escape closes the dialog. Tab or Shift+Tab onto the control shows it.
- Inside a modal `Dialog` or `Sheet`, keep the Tooltip in the dialog's content, as with Popover:
  anything outside the open dialog is inert.
- The panel inverts the page: `--ui-ink` ground, `--ui-surface` text, in both themes (D106). It
  mostly sits on a Card, a Dialog or a Table, and on their surface ground it read as part of what
  it covers (1.00:1 against a card); the inverted pair sets it apart from any surface (11.89 to
  18.08:1) with one measured pair, enough for one plain sentence. Its border is the page's surface
  colour, an edge where it meets the top bar's chrome (which equals the ink in light themes), and
  forced colours draw it as a line.
