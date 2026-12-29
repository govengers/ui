---
name: HoverCard
tier: primitive
group: Overlays
line: Who or what a name in the text is, beside the name, by hover, focus and tap
intent: [hover card, person card, profile card, preview on hover, link preview, who is this, user popover, mention card, customer at a glance]
uses: [place, focus, Tooltip]
livewire: false
status: ready
laws: [law-of-proximity, paradox-of-the-active-user]
---

# HoverCard

A name in a text, a list or a table, and a small card with who or what that is: a person with their job and
local time, a customer with what is still open. A pointer that rests on the name brings it, so does the
keyboard focus. A press on a name that is a button keeps the card open and goes into it, which is also the
way on a touch screen. A name that is a link stays a link: a press follows it, on every device.

## When to use it

- A person, a customer or an invoice is named where the talk is about something else, and one look is enough.
- The two or three things people do with a person: write, call.

## Use something else when

- One plain sentence: [Tooltip](../Tooltip/Tooltip.md).
- Something is changed in it, or it is opened by a button that says what it does: [Popover](../Popover/Popover.md).
- A list of actions: [Menu](../Menu/Menu.md).
- Everything about the thing: its own page, or [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `HoverCard.vue` | to use it: skim; to change it: read | the behaviour, the times |
| `ui/Tooltip/tooltip.ts`, `ui/place.ts`, `ui/focus.ts` | only when changing when it shows, where it stands or where the focus goes | copy them too |
| `ui/motion.css`, `.ui-panel`; `ui/base.css`, `.ui-fade-end` | only when changing how it comes or fades | shared by every panel |

Do not load:

| Skip | Why |
|------|-----|
| `HoverCard.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<HoverCard :label="person.name" @open="load(person.id)">
  <button type="button" class="name">{{ person.name }}</button>
  <template #card="{ close }">
    <strong>{{ person.name }}</strong>
    <p>{{ person.role }}</p>
    <Button size="sm" data-action="openDirect" @click="openDirect({ person: person.id }), close()">Message</Button>
  </template>
</HoverCard>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `label` | `string` | required | names the card for assistive technology: the person, the customer |
| `placement` | `auto \| bottom \| top \| end \| start` | `auto` | as Popover's. `top` in a conversation, so that what the person wrote stays in sight; `end` for names in a narrow list at the edge of the page |
| `align` | `start \| center \| end` | `start` | what of the card lines up with the name |

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | none | it is about to show: load what it needs now, not for every name on the page |
| `close` | none | it closed |

A template ref has `show()`, seen without a press and without taking the focus, and `close()`.

## Slots

| Slot | Content |
|------|---------|
| default | the name: one `<button type="button">`, or one link. Nothing else takes the keyboard there |
| `card` | what the card shows, only in the page while it is seen. Gets `close`, for the buttons in it |

What has to be loaded stands in a `Skeleton` with `loading` in the height it will have; keep the answer, the
person comes back to the same names.

## Timing

`cardDelay` (400 ms of rest before it comes, by pointer or focus), `cardNext` (80 ms beside a card that was
just read), `cardGrace` (200 ms it survives after the pointer left name and card, for the way over). The gap
between them belongs to the card. A name that scrolls under a pointer at rest asks for nothing. Only one card
is shown, one kept by a press gives way to no other, and one that is read by key only to a pointer that rests
on another name for all of `cardDelay`.

## Keys

| Key | What |
|-----|------|
| Tab onto the name | the card comes after `cardDelay`; the next Tab goes on to the next name, not into the card |
| Enter, Space on a button | opens it at once and goes in |
| Enter on a link | follows it |
| ArrowDown while it shows | goes in, from a link too |
| Escape | closes it, focus back on the name. A menu open in the card closes first, a dialog under it stays |
| Tab past the last control in it | closes it and goes on in the page |

## Motion

It grows from the name (`.ui-panel` of `ui/motion.css`). By key, or beside one that was just read, it stands
at once.

## Agent

The name is a button with its text as its name and `aria-expanded`; pressed, the card is a `dialog` with
`label` as its name and its buttons carry `data-action`. While only hover or focus of a driver shows it, press
the name first.

## Gotchas

- Never the only place of a fact, for a link least of all: on a touch screen its card never shows. What it
  says is on the page the link goes to.
- The button only opens the card. If a press on the name should do something of its own, the name is a link.
- A screen reader hears a button that opens a dialog, and for a link nothing: that a card is seen by focus
  alone is not told.
- The name is your element, so its height for a finger is yours, too: 44 px at `(pointer: coarse)`, and
  `margin-block: calc((1lh - var(--ui-touch-min)) / 2)` so that the line does not grow. The demo has it.
- Not every name on the page: where each row of a table is that person, the card says what the row says.
- No HoverCard in a HoverCard, and no Tooltip on the name: only one of a kind is shown, two kinds lie over
  each other.
- What is in the card stands in the name's place in the page: a row that opens on a press has to leave
  presses on buttons and `[role="dialog"]` alone.
- It is at most 22rem wide and at least 15rem, so that short facts do not make a sliver.
