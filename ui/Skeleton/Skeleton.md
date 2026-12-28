---
name: Skeleton
tier: primitive
group: Messages
line: Placeholder in the shape of what is loading, and the way from it to the result
intent: [skeleton, loading state, loading placeholder, shimmer, loader, spinner, placeholder text, content loader, loading list, loading card]
uses: [focus]
livewire: false
status: ready
laws: [doherty-threshold, law-of-pragnanz]
---

# Skeleton

The shape of what is loading, in the place it will have: words, list rows, cards, key figures, a circle, a
rectangle. It shows after `--ui-loading-delay`, so a quick answer shows nothing, and breathes slowly while it
waits. Wrapped around the result with `loading` it does the whole way: the shape, then the result, which fades in
if somebody saw the shape.

## When to use it

- The first load of a part of a page, in the shape and height of what will stand there.
- Around the result, with `loading`, wherever the page only knows "loading or not".

## Use something else when

- A Button that is working: the `loading` of [Button](../Button/Button.md).
- Rows of a table: the `loading` of [Table](../Table/Table.md).
- A task that reports its progress: [JobProgress](../blocks/JobProgress/JobProgress.md).
- Loaded, and nothing there: [EmptyState](../EmptyState/EmptyState.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Skeleton.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look or the delay | `--ui-skeleton`, `--ui-loading-delay`, the card tokens |

Do not load:

| Skip | Why |
|------|-----|
| `Skeleton.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<!-- Only while there is nothing yet: a refresh keeps the rows, and what the person does in them. -->
<Skeleton :loading="orders.loading.value && !orders.items.value.length" shape="row" :count="6">
  <EmptyState v-if="orders.error.value && !orders.items.value.length" kind="failed" :description="errorText(orders.error.value, t)">
    <template #action><Button @click="orders.retry()">Try again</Button></template>
  </EmptyState>
  <OrderList v-else :orders="orders.items.value" />
</Skeleton>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `shape` | `text \| circle \| rect \| row \| card \| figure` | `text` | `row`: a list row with a picture, words and a value at its end. `card`: a [Card](../Card/Card.md) with title and words. `figure`: a [Figure](../Figure/Figure.md) with label, value and comparison |
| `lines` | `number` | by shape | lines of words: 1 in a `text`, 2 in a `row`, 3 in a `card` |
| `count` | `number` | `1` | how many of a `row`, a `card` or a `figure`. Cards fill a grid of columns of at least 16rem |
| `lead` | `circle \| square \| none` | `circle` | what stands before the words of a `row`: a person, a file, nothing |
| `width` | `string` | none | a CSS length, applied as inline style; never wider than its box. Without it a circle is as large as an [Avatar](../Avatar/Avatar.md), the others have the full width |
| `height` | `string` | none | a CSS length, applied as inline style; `rect` defaults to `--ui-space-16`, a circle follows its width |
| `loading` | `boolean` | none | only around a result: `true` shows the shape, `false` the default slot. Without the prop the Skeleton is the placeholder alone |

## Slots

| Slot | Content |
|------|---------|
| default | the result, with `loading` |
| `shape` | with `loading`: a shape of your own, made of Skeletons and your layout |

## Keys

Is the result loaded anew while the focus is in it ("Try again"), its place holds the focus and gives it to the first
control of what comes. On a touch screen it keeps it where that is a text field, whose keyboard nobody asked for.

## Motion

- It comes after `--ui-loading-delay` with a fade, its place held from the start: nothing moves when it shows.
- One slow beat for the whole shape, opacity only. Reduced motion takes the beat, not the delay.
- The result fades in over the leaving shape in `--ui-duration-fast`. It can be read and pressed from its first frame, nothing
  waits for the fade. Was the shape never seen, the result is there in one frame.

## Texts

`ui.loading`.

## Agent

Placeholders carry `aria-hidden="true"`. With `loading` the box around the result says `aria-busy` and "Loading" by
itself; without it the block or the page sets `aria-busy="true"` on the container that loads.

Nothing is read out by itself: several of them stand on one page. What a person asked for with a press the page says
in one `role="status"` of its own that is there from the start: "4 deliveries", "No deliveries today".

## Gotchas

- Only for the first load. A refetch keeps the old data on screen, as in the example.
- Where one figure leads and others support it, give each [Figure](../Figure/Figure.md) its `loading`: it knows its own size.
- Four figures stand in one line or two by two. Where the page breaks its own differently, give `shape` its grid.
- A failed read is neither loading nor a result: show the [Banner](../Banner/Banner.md) or
  [EmptyState](../EmptyState/EmptyState.md) with `kind="failed"` instead of this piece.
- A `text` of n lines is exactly n lines high in the type around it. Put it into the heading or the paragraph whose
  words are missing, and it has their size.
- Its colour is mixed from `currentColor`, so it shows wherever text shows: in a dark navigation, on paper, on a chosen
  row. On a ground of your own set `color` as well.
- `width` and `height` are the only inline styles in the collection; they take lengths, never colours.
- The delay runs again when its box is made anew: an ancestor back from `display: none`, another parent.
- With `loading` the result stands in a box of its own. In a flex row give the Skeleton the `flex` the result would have.
