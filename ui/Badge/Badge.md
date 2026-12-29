---
name: Badge
tier: primitive
group: Surfaces
line: A word or a number someone has to notice: a state, a count, a tag that can be taken away
intent: [chip, pill, status dot, badge, status label, count, tag, removable tag, unread count]
uses: [focus, Icon, Tooltip]
livewire: false
status: ready
laws: [aesthetic-usability-effect, law-of-pragnanz, law-of-similarity, von-restorff-effect]
---

# Badge

A word or a number on a tinted ground: "12 days late", "3", "Frame contract". It is for the case someone
has to see. The normal case beside it is `plain`: the same words without a ground, so that in a column of
invoices only the late one stands out.

## When to use it

- A state that asks for something, in a list or beside a title: "Overdue", "On hold".
- A count on a tab, a button or a heading: `count`.
- A tag or a chosen filter, also one that can be taken away: `removable`.

## Use something else when

- Something to press: [Button](../Button/Button.md), with `aria-pressed` when it is on or off.
- A state with its next steps: [WorkflowStatus](../blocks/WorkflowStatus/WorkflowStatus.md).
- A number that matters on its own: [StatusTile](../StatusTile/StatusTile.md).
- Whether a person is there: the `status` of [Avatar](../Avatar/Avatar.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Badge.vue` | to use it: skim; to change it: read | the behaviour |
| [`focus`](../focus.md) | when changing how one is taken away | where the focus goes |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Badge.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `variant` | `neutral \| accent \| info \| success \| warning \| danger` | `neutral` | `info`: in work. `success`: good and worth knowing. `warning`: waits for someone. `danger`: late, failed, refused. `accent`: chosen, new |
| `size` | `sm \| md` | `md` | 24 and 20px high; `sm` inside a control or a dense row |
| `plain` | `boolean` | none | `true`: no ground, the size and ink of the text around it: the normal case. `false`, given on purpose, is the coloured one among plain ones: its ground hangs out of the column, so that "Paid" and "12 days late" begin at the same place and the row is as high as the others |
| `dot` | `boolean` | `false` | a dot in the colour of the variant; with `plain`, where every row has a state |
| `count` | `number` | none | a number instead of the slot, round (square in a look without round corners), written in the reader's language |
| `max` | `number` | none | the highest number written out: 99 shows 120 as "99+" |
| `label` | `string` | none | what a screen reader says instead of the bare number: "3 cards" |
| `removable` | `boolean` | `false` | a cross at its end, whose tooltip has the whole text; on touch screens the whole is at least 44px high, and a text too long for one line takes as many as it needs |

```vue
<Badge :variant="late ? 'danger' : 'neutral'" :plain="!late">{{ late ? `${days} days late` : 'Paid' }}</Badge>
<Badge v-for="tag in tags" :key="tag.id" removable @remove="untag(tag)">{{ tag.name }}</Badge>
```

## Slots

| Slot | Content |
|------|---------|
| default | the text; it stays on one line and ends in dots where there is no room, the pointer shows the rest |
| `icon` | an `Icon` before it, where it says more than the colour |

## Events

| Event | Payload | When |
|-------|---------|------|
| `remove` | none | the cross was pressed, or Delete or Backspace on it; a key that is held down takes away one. The page takes it away, the focus goes to the cross of the next one, else to the one before |

## Keys

| Keys | What |
|------|------|
| `Enter`, `Space`, `Delete`, `Backspace` | on the cross: takes it away |

## Motion

Another `variant` fades over in `--ui-duration`. A number that changes is there at once. Around tags that come and go
the page puts `<TransitionGroup name="ui-list">` (`ui/motion.css`). They stand beside each other, so one that is taken away goes at
once and the others close up: `@leave="(_tag, done) => done()"`.

## Texts

`ui.remove`.

## Agent

A badge is text, not a control: the accessibility tree reads its words, or the `label` of a number. A status badge says
the status in words ("Overdue"), so the agent and a screen reader get it without the colour. The cross is a button
named "Remove <text>".

## Gotchas

- The same badge on almost every row says nothing: make the normal one `plain`.
- One sign is enough: a tinted ground or a dot, not both. Colour alone never carries the meaning, the word does.
- The corners belong to the look (`--ui-radius-badge`), so there is no round variant for words.
- A text that is cut shows the rest to a mouse only. What a finger or the keyboard has to be able to read is no badge, or gets the room.
- `count` shows 0 as well: leave the Badge out where nothing waits.
- In a column always write `:plain="..."`, also where it is false: that is what lines the words up. Not behind other words in
  the same cell, which the ground would touch. Outside a column, as beside the title of a PageHeader, `false` would pull the
  ground against its neighbour: write `:plain="calm || undefined"` there.
- The grounds are tints of what is under them, so a Badge has a shape on the page as on a card. How strong, and
  whether a line in the colour of the state goes round them, belongs to the look: `--ui-badge-tint`, `--ui-badge-line`. In
  `signal` they are full, with `--ui-on-badge` for the words: so keep a Badge to what is not normal. On a picture or a
  filled bar it has no shape that is measured.
- `accent` is the colour of the look, which may be yellow or green, or its ink: never use it for a state of work, that is `info`.
