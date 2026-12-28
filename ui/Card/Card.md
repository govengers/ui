---
name: Card
tier: primitive
group: Surfaces
line: Surface with an optional title, actions and footer
intent: [panel, box, tile, link card, card, surface, section container]
uses: []
livewire: false
status: ready
laws: [aesthetic-usability-effect, chunking, law-of-common-region, law-of-pragnanz]
---

# Card

One surface: an optional header with a title and actions, a body, an optional footer. `flush`
lets a Table fill the body edge to edge; `to` turns the whole card into a router link.

## When to use it

- One topic that has to be told apart from its neighbours, or a thing that is one link as a whole
  (`to`).
- `flush` lets a Table fill it from edge to edge.

## Use something else when

- Space and a heading are enough: [Page](../Page/Page.md) alone.
- One key figure: [StatusTile](../blocks/StatusTile/StatusTile.md).
- An edit form: [DetailForm](../blocks/DetailForm/DetailForm.md) brings its card with it.
- Content over the page: [Dialog](../Dialog/Dialog.md) or [Sheet](../Sheet/Sheet.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Card.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Card.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | none | rendered as an `h2` in `--ui-text-lg`; ignored when the `header` slot is given |
| `as` | `div \| article \| section` | `div` | the root element; `article` for a self-contained item, `section` for a titled part of a page |
| `flush` | `boolean` | `false` | no body padding; header and footer keep theirs |
| `interactive` | `boolean` | `false` | stronger border and shadow on hover, and the pointer cursor; implied by `to`; nothing moves (D122) |
| `to` | `RouteLocationRaw` | none | renders a `RouterLink` root instead of `as` |

## Slots

| Slot | Content |
|------|---------|
| default | the body |
| `header` | replaces the title (another heading level, a title with a Badge) |
| `actions` | Buttons right of the title |
| `footer` | below a divider, right-aligned: usually Buttons |

## Agent

A card is a region, not a control. Its actions are Buttons in the `actions` or `footer` slot and
carry `data-action` like everywhere else (D23). A link card is followed by its href.

## Gotchas

- The title is always an `h2`. Under a card that is itself inside an `h2` section, pass the
  heading through the `header` slot at the right level.
- `interactive` without `to` only styles. A click handler on a `div` is not reachable by
  keyboard, so the same action must also be a real control inside the card (a Button or a link in
  the title); the card click is a convenience on top.
- With `to`, the whole card is one link: no Buttons or links inside it (nested interactive
  content is invalid and unreachable). Put them on a non-link card instead.
- `overflow: hidden` clips the body to the radius; a popover or menu opened from inside escapes
  only through the top layer (`popover`, `<dialog>`), which is the native way anyway.
- `flush` content needs no corners of its own: the same clip rounds it. Something with its own
  corners closer than `--ui-radius-card` to both edges of a card corner (an image or a panel
  with a thin inset) takes `max(0px, calc(var(--ui-radius-card) - <inset>))`, the inset counting
  the card's border width, so the two curves stay concentric (the shape comment in
  `ui/tokens.css`). Pieces in the padded header, body and footer keep their own radius: their
  inline inset is `--ui-card-p`, wider than the card's radius in every shipped preset and
  density.
