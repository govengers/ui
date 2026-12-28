---
name: AvatarGroup
tier: primitive
group: Surfaces
line: Who belongs to one thing, as a few overlapping discs and "+3", with every name one press away
intent: [avatar stack, facepile, assignees, team members, who is here, crew, participants, seen by]
uses: [Avatar, focus, format, Icon, Popover, Tooltip]
livewire: false
status: ready
laws: [millers-law]
---

# AvatarGroup

Several people in the width of a few discs, the rest as a number. The whole is one control: hover and
keyboard focus say the names (hover after the wait of every [Tooltip](../Tooltip/Tooltip.md)), a press (and so a finger) opens the list with everybody, their role
and whether they are there. The gap between two discs is cut out, so it is right on every ground, and the
overlap never covers a letter.

## When to use it

- Who is on a job, an order, a card, in a document right now; who has read or agreed.

## Use something else when

- One person: [Avatar](../Avatar/Avatar.md), with the name beside it.
- The names are what one reads the list for: a column of the [Table](../Table/Table.md), written out.
- Who has to agree in which order: [ApprovalRoute](../blocks/ApprovalRoute/ApprovalRoute.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `AvatarGroup.vue` | to use it: skim; to change it: read | the control, the names, the list |
| `AvatarStack.vue`, `people.ts` | only when changing the discs, or who gets one | copy them along, the piece needs them |
| the card of `Avatar` | for `kind`, `icon` and pictures | each disc is one |
| [`focus`](../focus.md) | only when changing what happens when the last one goes | where the focus goes |

Do not load:

| Skip | Why |
|------|-----|
| `AvatarGroup.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<AvatarGroup :people="job.crew.map(({ id, name, photo, role }) => ({ id, name, src: photo, detail: role }))" label="Crew" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `people` | `AvatarPerson[]` | required | `{ name, id?, src?, kind?, icon?, status?, detail? }`; the first ones get a disc, so put those first who matter here |
| `label` | `string` | required | what they are here: "Crew", "Has read it". The name of the control and the heading of the list |
| `max` | `number` | `4` | discs at most, the one with the number among them, and never fewer than two: one face and the number, or two faces. "+1" never comes: it takes no more room to show that one |
| `size` | `xs \| sm \| md \| lg` | `sm` | as Avatar's |
| `static` | `boolean` | `false` | nothing to press, for inside a link, a Button or a row that is pressed as a whole |

## Slots

| Slot | Content |
|------|---------|
| `empty` | what stands there for nobody, instead of "Nobody": a Button "Assign somebody" |

## Keys

| Keys | What |
|------|------|
| `Tab` | one stop for the whole group; the names show |
| `Enter`, `Space` | the list; `Escape` closes it and goes back |

## Motion

The list comes as Popover's. Discs do not move when somebody joins or leaves: others cause that, and a row of
faces that shifts by itself takes the eye off the work.

## Texts

`ui.nobody`, `ui.namesMore`, `ui.online`, `ui.offline`, `ui.busy`, and `ui.unknownPerson`, `ui.unknownCompany`, `ui.unknownAgent`
for somebody without a name. The names are joined by `Intl.ListFormat`.

## Agent

The button is named "<label>: <names of the discs> and 3 more", with `aria-haspopup="dialog"`; the panel lists every
name. With `static` it is one image named "<label>: <all names>", up to twelve of them.

## Gotchas

- `status` shows in the list only: on discs that overlap the mark of one would lie under the next. There it
  is the mark on the face; its word is only read out, so what somebody does now goes into `detail`.
- A button in a link or in a pressed row is not allowed and not reachable: `static` there. A finger gets no
  names then, so the page behind the link has to have them.
- The list has the order of `people`. With many: first those who matter here, then the rest by family name, so that one is found.
- More than twelve names are cut in the tooltip ("and 120 more"), never in the list.
- On touch the target is 44px high and takes no more room in the row for it: keep 8px free above and below, 12px at `xs`.
- On a ground of your own that is dark by day set `color-scheme` there (`var(--ui-chrome-scheme)` on the chrome), or its ring and
  its hover have the colours of the day.
