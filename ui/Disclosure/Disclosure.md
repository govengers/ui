---
name: Disclosure
tier: primitive
group: Surfaces
line: A row, or a small line in a text, that opens what belongs to it
intent: [accordion, collapse, collapsible, details, expander, show more, advanced options, faq, disclosure]
uses: [Icon]
livewire: false
status: ready
laws: [cognitive-load, hicks-law, serial-position-effect]
---

# Disclosure

A row that opens what belongs to it, on the native `<details>`. Closed it already says what one would
open it for. The height follows, in and out, whatever is inside.

## When to use it

- Parts of a page that most people do not need today: terms of a customer, older agreements, questions.
- What a form needs less often: `quiet`, with the number of things that are set in it.
- The detail behind a sentence: what the server answered, how something was counted (`quiet`).

## Use something else when

- Everybody needs it: show it, in a [Card](../Card/Card.md) or under a heading. What is closed is overlooked.
- One of several views of the same thing: [Tabs](../Tabs/Tabs.md).
- Actions: [Menu](../Menu/Menu.md). Something short beside a control: [Popover](../Popover/Popover.md).
- One of many records: [DetailDrawer](../blocks/DetailDrawer/DetailDrawer.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Disclosure.vue` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `Disclosure.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `open` | `boolean` | `false` | `v-model:open`; without it the piece keeps it itself |
| `label` | `string` | none | what is inside ("Delivery"), never "More" or "Details" alone |
| `hint` | `string` | none | muted, at the end of the row: what is set inside, how many, since when. It stays while it is open |
| `level` | `2 \| 3 \| 4` | none | the label is a heading of this level: for parts of a page, not in a form. Some browsers leave headings in a row like this out of their list of headings: put one of its own above parts that somebody has to find that way |
| `quiet` | `boolean` | `false` | a small line as wide as its words, for forms and texts. The content then starts at the edge |
| `group` | `string` | none | of those with the same name on the page one is open at a time. Two that start open: the first stays |

## Slots

| Slot | Content |
|------|---------|
| default | what it opens. Scope `{ shown }`: true from opening until it has folded up |
| `label` | in place of `label`: words only, no controls |
| `hint` | in place of `hint`: a Badge with a state |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:open` | `boolean` | on the press, before anything moved; also when the browser opened it (search in the page, link to an anchor). Not when the page itself sets `open` |

## Recipes

Several under each other are divided by rules on their own. "Open all" is the page's own state:

```vue
<Disclosure v-for="part in parts" :key="part.key" :open="open.has(part.key)" :label="part.label" :hint="part.hint" :level="3" @update:open="turn(part.key, $event)">
```

Fetch only when it is wanted: a part of your own that reads when it is made, with its [Skeleton](../Skeleton/Skeleton.md)
and its failure. It is made however the row was opened: by a press, by the page, from the start, by a search in the page.

```vue
<Disclosure label="Older agreements" hint="12"><template #default="{ shown }"><OlderAgreements v-if="shown" :customer="customer.id" /></template></Disclosure>
```

Not for the fields of a form: `v-if="shown"` takes them away with what was typed, and nobody could say what was refused.
Leave them in, closed they cost nothing.

## Keys

<kbd>Tab</kbd> comes to every row, <kbd>Enter</kbd> and <kbd>Space</kbd> open and close. What is closed is not in the
order of the keyboard, from the press on. When a page closes one that holds the focus, the row gets it.

## Motion

The height takes `--ui-duration-move`, the content fades with it; a press in between turns it round where it is.
Under reduced motion it is open at once and only fades. What the browser opens by itself, or a refused field, does not
move: somebody is on the way into it. In a `group` the pressed row stays under the pointer while the one above it closes, unless somebody scrolls meanwhile.

## Texts

`ui.toCorrect`.

## Agent

`<details>` with `<summary>`: the state is `open` on the element. It stays `open` while it folds up
(`--ui-duration-move`, another time in every look); `data-open` on the root is what was asked for. Read a closed one without opening it: the content is in the page.

## Gotchas

- No Button and no link in the row: a press there is a press on the row. Put them into the content, or beside it.
- `group` closes what the person may want to compare. Take it only where the parts exclude each other.
- A field in a closed one that is refused, by a check of the browser or by the server, opens it at once, and the
  focus can go to it. It is found by `aria-invalid`, which [Field](../Field/Field.md) sets. Closed again before that is
  corrected, its row shows the sign for it. Of a `group` only the first refused one opens, the others show the sign.
- The ground under the pointer reaches `--ui-space-2` past the words on both sides. In a box that clips and
  has no padding it is cut there.
- On paper only the rows of closed ones are printed. Open what belongs on the paper.
