---
name: BrandPanel
tier: primitive
group: Surfaces
line: The brand's ground beside a sign-in: the drawing of the look, a name, one sentence
intent: [hero panel, sign-in artwork, background pattern, brand panel, login side panel, pattern background, decoration, illustration, product picture]
uses: []
livewire: false
status: ready
laws: [aesthetic-usability-effect]
---

# BrandPanel

A ground in the brand's colour that says whose product this is: the drawing of the look above, below it the name,
large, and one sentence as text. Whoever arrives at a sign-in checks where she is; a promise in that place is read
by nobody. The words have ground of their own, so no line runs through them, and the drawing is a tile: sharp, and
never stretched, in a strip of 5rem as in half a screen.

## When to use it

- The half beside a sign-in on a wide screen, and as `shape="band"` a strip over the form on a phone.
- `shape="band"` across a page, for the one thing everybody has to know: closed over the holidays, a new site.
  Without a `name` the sentence leads.
- `plain`: the ground of the one figure or list that leads a page.

## Use something else when

- Ordinary content: [Card](../Card/Card.md).
- Navigation in the brand's colours: [AppShell](../AppShell/AppShell.md).
- Nothing is there yet: [EmptyState](../EmptyState/EmptyState.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `BrandPanel.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/presets/<preset>.css`, `--ui-brand-pattern` | for a drawing of your own | what the drawing is |
| `ui/tokens.css` | only when changing the look | `--ui-chrome`, `--ui-on-chrome`, `--ui-brand-mark`, `--ui-brand-small`, `--ui-brand-parts` |

Do not load:

| Skip | Why |
|------|-----|
| `BrandPanel.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<LoginPage v-bind="page">
  <template #aside="{ shape }"><BrandPanel :shape="shape" :name="t('auth.app')" :line="t('auth.line')" :note="shape === 'panel' ? t('auth.help') : undefined" /></template>
  <template #after><p class="help">{{ t('auth.help') }}</p></template>
</LoginPage>

<style scoped>
/* Under the form as long as the brand is a strip over it. */
@container login-page (min-width: 56rem) { .help { display: none; } }
</style>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `name` | `string` | none | the product or the company, where there is no logo; it leads, and grows and shrinks with the panel's width, a size smaller from 25 characters on |
| `line` | `string` | none | under it, one sentence that says what it is: "Orders, stock and invoices of the roastery". Without a name or a logo it leads itself: a notice, large up to 60 characters, as text beyond |
| `note` | `string` | none | small, under it: who helps, where you are, a version |
| `image` | `string` | none | the address of a picture in place of the drawing; it fills the room above the words, in a `band` a piece of 5 to 2 at its end, and is not read out |
| `imageAt` | `string` | the middle | what of the picture has to be seen when it is cut, as in `object-position`: `50% 75%` |
| `shape` | `panel \| band` | `panel` | `band`: wider than high, the words at the start and the drawing beside them. On a phone a strip over the form, where the note has no room: help for somebody who cannot get in stands under the form then; from 40rem on a notice across the page |
| `plain` | `boolean` | `false` | no drawing: a ground for what stands in the slot |

## Slots

| Slot | Props | Purpose |
|------|-------|---------|
| `logo` | none | in place of `name`: the variant made for the chrome of your look, dark in most |
| `default` | none | between the sentence and the note: a `Figure`, an `ItemList`, a `Chart` with `ground="chrome"` |

## The drawing

Each preset brings its own in `--ui-brand-pattern`, a value for `mask`: an SVG tile as a data URI with its place and
its repeat. Black is painted in `--ui-brand-mark`, and its opacity is how strong. `paper` has a floor in herringbone, `slate`
twelve signals over time, `ledger` a page of an account book, `signal` the loading bays of a hall, `harbour` the depth
lines of a sea chart, `orchard` a planting plan, `soft` big and small
round tiles. `neutral` has `none`: name, sentence and note stand together at half the height of the ground, beside the form,
in a band the note beside them. In soft the drawing (or the picture) and the words are two tiles
themselves, `--ui-brand-parts: apart`, and what is around the panel shows between them.

For a brand of your own: one tile, seamless, lines of 1px, drawn from the bottom up (`0 100%`), for a thing the
product is about. A line that leaves the tile comes in again on the other side, or it is seen at every seam. It does not fade:
where the words begin it ends, and a drawing whose lines run in all directions brings its own edge as further layers
of the mask, like the border with the scale of minutes on harbour's chart. Where there are whole things in it, like
the doors of signal's bays, two things keep them whole: `--ui-brand-small` says how small the drawing may get where it
has little height (`0.12`), and a layer with `intersect` as wide as `round(down, 100%, <one bay>)` ends it after a whole bay.

```css
--ui-brand-pattern: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' fill='none' stroke='black'><path d='M0 47.5H48M23.5 0V48'/></svg>") 0 100%;
```

## Motion

None. Beside a form a drawing that moves takes the eye from the field.

## Agent

Text in reading order: name, sentence, slot, note. The drawing is hidden and a picture has an empty `alt`.

## Gotchas

- It fills its parent: give the parent a height, or there is no room for the drawing. What does not fit, the drawing
  gives up first, then the panel grows. Wider than twice its height it is a `band`, or the words take all there is.
- What stands on it takes the dark half of every token, in both themes (a look with a pale chrome: `--ui-chrome-scheme`), and lays its grounds over the chrome: a Figure,
  an [ItemList](../ItemList/ItemList.md), a Button read well. A Card brings a ground of its own and does not belong on it.
- Something that reaches to its edge, like a list whose rows have a ground, takes back `--ui-brand-p`, its padding:
  `margin-inline: calc(-1 * var(--ui-brand-p)); --ui-list-p: var(--ui-brand-p)`.
- One sentence. Three selling points and a quotation are a home page.
- No `#` in the tile: it ends the address. Colours are not needed, it is a mask.
