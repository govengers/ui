---
name: Avatar
tier: primitive
group: Surfaces
line: Who is meant, small: picture or initials of a person, a company or an agent, with presence
intent: [profile picture, online status, user picture, avatar, initials, presence, unknown person, company logo, agent icon]
uses: [Icon]
livewire: false
status: ready
laws: [law-of-pragnanz]
---

# Avatar

A person is round; a company and an agent are square, so nobody takes one for the other. Without a
picture the initials stand on a quiet ground that comes from the name: the same person looks the same
in every list. The initials are always there and the
picture fades in over them, so a slow or a broken one leaves no hole.

## When to use it

- Beside a name, in a list, a message or the user menu: the eye finds its row by it.
- For who is here or away, with `status`.

## Use something else when

- Several people in one place: [AvatarGroup](../AvatarGroup/AvatarGroup.md).
- A symbol for a thing: [Icon](../Icon/Icon.md).
- Something to press: a [Button](../Button/Button.md) with a `label` around it, for example as the
  trigger of [Menu](../Menu/Menu.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Avatar.vue` | to use it: skim; to change it: read | the behaviour |
| `initials.ts` | only when a name gets the wrong letters or ground | copy it along, the piece needs it |
| the card of `Icon` | when an agent needs another sign | the names of the icons |
| `ui/tokens.md` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Avatar.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<Avatar :name="user.name" :src="user.picture" status="online" />
<Avatar :name="customer.name" kind="company" size="sm" aria-hidden="true" /> {{ customer.name }}
<Avatar name="Invoice reader" kind="agent" icon="receipt-text" />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `name` | `string` | required | the whole name; initials, ground and accessible name come from it. Blank: a sign on a tint of the text around it |
| `src` | `string` | none | the picture; loaded when it comes near the screen. If it fails the initials stay |
| `alt` | `string` | `name` | the accessible name, where it is another one; both blank: `ui.unknownPerson`, `ui.unknownCompany` or `ui.unknownAgent` |
| `kind` | `person \| company \| agent` | `person` | round, square, square with the `bot` icon |
| `photo` | `boolean` | `false` | the picture of a company is a photograph of it, not its logo: it fills the square |
| `icon` | `IconName` | none | a sign instead of the initials: the job of an agent, a shared mailbox |
| `size` | `xs \| sm \| md \| lg` | `md` | 1.25, 1.75, 2.5 and 3.5rem. `xs` goes into a line of text and has one letter |
| `status` | `online \| offline \| busy \| none` | `none` | a dot, a ring, a dot with a bar; its word joins the accessible name |

## Motion

The picture fades in over the initials (`--ui-duration`), which go in the first quarter of it, once per
`src` and not when it stood on this page before. A new status takes the place of the old one by `ui-swap`. Presence does not pulse: a dot that
moves all day in the corner of the eye says nothing more than one that stands still.

## Texts

`ui.online`, `ui.offline`, `ui.busy`, `ui.unknownPerson`, `ui.unknownCompany` and `ui.unknownAgent` in `ui/messages.ts`.

## Agent

The root is `role="img"` with `aria-label` "<alt>, <status>", e.g. "Ada Lovelace, Online", or
"Unknown person, Busy" without a name; the picture in it is decorative (`alt=""`).

## Gotchas

- With the name in text beside it: `aria-hidden="true"`, or a screen reader says it twice. Say a
  status in words then, for it goes with it.
- The initials are the first letters of the first and the last word that is a name. Titles, "van" at the front,
  "GmbH & Co. KG" and what stands in brackets do not count; "Weber, Anna" and a mail address work too.
- The ground says nothing but "the same one again", and a look may leave it grey (`--ui-avatar-tint: 0%`, neutral). It is mixed from `--ui-chart-1` to `-6`, so six
  people can share three colours. Neither letters nor colour tell two people of the same initials apart: the name stands beside it.
- The mark stands in a notch cut out of the disc and needs no ring: it is right on a hovered row, on the
  bar at the side and on a photo. On a ground of your own that is dark by day too, set `--ui-avatar-scheme: dark` around it, and the
  mark takes its night colour (AppShell does it for its navigation). A shadow or an outline of your own on the disc is cut too.
- A company's picture is shown whole, on `--ui-paper`, but for the round corners of the square and the notch of a mark: a logo
  needs a margin in its file. With `photo` it fills the square, as a person's fills the disc. Give people square
  pictures with the face in the middle, twice the size they are shown in.
- Something of yours lies over its end: set `--ui-avatar-covered` to that width around it, and the initials
  stand in the middle of what is left (AvatarGroup does).
- Not a button. An avatar that opens the user menu goes inside a `Button` with a `label`.
