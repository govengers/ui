---
name: Spotlight
tier: primitive
group: Agents
line: Points at one thing on the page, with a sentence
intent: [coach mark, walkthrough, onboarding, spotlight, guide mode, show me where to click, highlight element, point at a field]
uses: [Button, Icon, agent, focus, format, tempo]
livewire: false
status: ready
laws: [goal-gradient-effect, law-of-uniform-connectedness, paradox-of-the-active-user]
---

# Spotlight

A ring around one element, the rest of the page dimmed, and a small card beside it with a sentence,
"Step 2 of 5", Back, Next and an X. Every press goes through to the real control; only the card takes
input. It works over an open dialog, scrolls its target into view and stays at it while the page moves.

## When to use it

- One thing on the page has to be found: a button, a field, a row, all of a form.
- The page decides what comes next, for example after a step of its own.

## Use something else when

- Several steps one after the other, over several pages: [Tour](../blocks/Tour/Tour.md).
- The clicks are done for the person: [AgentCursor](../AgentCursor/AgentCursor.md).
- A remark on hover: [Tooltip](../Tooltip/Tooltip.md).
- What a release brought: [WhatsNew](../blocks/WhatsNew/WhatsNew.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Spotlight.vue`, `stage.ts`, `spotlight.ts` | to use it: skim; to change it: read | the behaviour; `stage.ts` holds everything at its target, `spotlight.ts` is the geometry without a DOM |
| the cards of `Button`, `Icon`, `agent`, `focus` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Spotlight.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `DriveTarget \| null` | required | `{ action }`, `{ field }`, `{ page }` or `{ selector }`; `null` hides it, unless `open` says otherwise. The same target in a new object changes nothing |
| `text` | `string` | required | the sentence |
| `step` | `number` | none | with `total`: "Step 2 of 5" |
| `total` | `number` | none | |
| `canBack` | `boolean` | `false` | shows Back |
| `canNext` | `boolean` | `false` | shows the primary button |
| `nextLabel` | `string` | `ui.next`, on the last step `ui.done` | its words |
| `closeLabel` | `string` | `ui.close` | the name of the X |
| `closable` | `boolean` | `true` | `false`: no X, because the `actions` hold the way out; Escape still closes |
| `open` | `boolean` | none | `true` without a target: the card stands alone in the middle, a closing word |
| `placement` | `bottom \| top \| right \| left` | none | the side it takes if it has room there; without it below, above, beside |
| `missingText` | `string` | `ui.notHereYet` | what it says while the target is not there |
| `acting` | `boolean` | `false` | somebody else acts (AgentCursor): one line instead of a card, nothing dimmed, the focus stays |
| `wide` | `boolean` | `false` | what is asked for goes over more of the page than the target, a card that is moved: nothing dimmed, the bubble at the edge of the screen |
| `clear` | `DriveTarget` | none | with `wide`: what else the sentence speaks of, the row in which the result shows. Where the bubble would lie on it, it stands over it at the end of the screen; not on a phone |
| `pointer` | `boolean` | `false` | draws the agent's pointer on the target |
| `speed` | `number` | `1` | how fast ring and pointer travel |

## Slots

| Slot | Content |
|------|---------|
| default | under the sentence: the keys that do the same, a picture |
| `actions` | in place of Back and Next |

## Events

| Event | Payload | When |
|-------|---------|------|
| `next` | none | the primary button, Arrow Right in the card |
| `back` | none | Back, Arrow Left in the card |
| `close` | none | the X, or Escape anywhere; not where the X of a dialog is the target |
| `acted` | none | the person used the target: pressed it, gave its field a value, or closed the dialog with Escape where its X is the target |
| `found` | `there: boolean` | the target is there, or has not come for 400 ms |

## Exposes

`focus()` puts the focus on the primary button, else on the card, which is also where it goes when the card opens. `press()` lets pointer and ring dip as
a press does. `arrived()` resolves once ring and pointer stand at the target.

## Keys

| Keys | What it does |
|------|--------------|
| Escape | closes it, from anywhere; a dialog under it stays open and keeps what was typed. A list or a menu that has been opened since closes first. Where the X of a dialog (`data-modal-close`) is the target, Escape closes that dialog, and it counts as the press |
| Tab | from the last button of the card into the target; behind it where the target holds no control |
| Shift+Tab | from the target back to the card |
| Arrow Right, Arrow Left | in the card: next, back; mirrored in a right-to-left page |

## Motion

Ring and light travel to the next target in 200 to 400 ms; the card fades out where it stood, still
saying what it said there, and in with the next words where it belongs, growing from `--ui-scale-in` of the look. Then everything stands still: the one bright thing on
a dimmed page needs no second call. Under reduced motion nothing travels: ring and card are at the next place.

## Agent

The card carries `data-agent-ui`, so a running AgentCursor does not take a press on it for the person
taking over, and no plan can press its buttons. It is a `role="dialog"` that is not modal, named by its
sentence, which is read out when it changes.

## Texts

`ui.stepOf`, `ui.positionOf`, `ui.back`, `ui.next`, `ui.done`, `ui.close`, `ui.notHereYet`.

## Gotchas

- Targets resolve with `resolveTarget`: the first one a person can see and reach. Under an open dialog
  only what is in the dialog counts, so a target on the page behind it is missing until it closes.
- A target that is not there leaves the page bright and says `missingText`; the search goes on, and the
  ring comes once the element does. One that goes takes its ring along at once.
- For a button that sends a form, all of the form stays bright; for an answer of a DecisionCard all of its terms. In a
  dialog, a popover or a menu all of the panel does, and the card stands beside it, not on it; on a phone it stands above a sheet.
- It scrolls its target into the middle, under a sticky bar as far as `scroll-padding` on `<html>` says so. What
  the page moves away in the first 1.5 s, a list that goes to its end, is brought back, unless the person scrolls.
  In something that sticks and is all on the screen, a list beside a text, only its own box scrolls, never the page.
- Closed, the focus goes to the target's control, or to the target itself where it holds none, such as a
  row; on a touch screen not into a text field, because that opens the keyboard. It only takes the focus
  when nothing on the page has it. What held it goes on the way to the next target: the card takes it. So it does
  after a target that was used by key, where the page has put the focus on something else than the next one, and
  from what is there to be read, not used (`tabindex="-1"`): the main part of a new page, a receipt. After a press of the pointer it
  leaves the focus where the page put it, but the first Enter or Space on a control that is not the one shown, a box to tick among them, brings it to the card.
- A link that is opened in another tab or window (Ctrl, Cmd or Shift with the press) is not used: this page has not moved.
- The card keeps the field's label and its hint readable, not the fields around it. The buttons in one line with its target it leaves
  free where another side has room: whoever is asked to press Save can press Cancel, too.
- Its layer is a manual popover that moves into the open dialog: it stands above menus and toasts that
  open later. Do not add a z-index. A card at the lower edge (`wide`, `acting`) stands above the toasts, so that their Undo can be pressed,
  and one that opens later beside the one that stands there. One at its target goes to another side of it then.
