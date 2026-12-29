---
name: PageViewer
tier: block
group: Files
line: The pages of a document: size, thumbnails, words, notes, marks tied to fields
intent: [document viewer, pdf viewer, invoice preview, page preview, annotate document, highlight field, scan, receipt beside form, document capture, page thumbnails, search in document, print preview, comment pin]
uses: [Button, EmptyState, FileTile, focus, format, Icon, Input, Menu, modal, Popover, scroll, shortcuts, Skeleton, tempo, Tooltip, zoom]
livewire: false
status: ready
laws: [law-of-proximity, doherty-threshold, jakobs-law, working-memory]
---

# PageViewer

Shows the pages of a document as paper: drawn from a slot, or as pictures. One reads it at any size, goes from page to
page, finds words and puts notes on it. A place on the page and the field beside it belong together: one lights up with
the other, from both sides. Paper stays light in the dark theme.

## When to use it

- A receipt or a contract beside the fields that were read from it.
- A document of your application as it will be printed or sent: an invoice while somebody writes it.
- `PagePaper` with `thumb` alone, for the small page in a list or a tile.

## Use something else when

- Two versions of a text: [Diff](../Diff/Diff.md).
- Pictures over the page, one after the other: [Lightbox](../Lightbox/Lightbox.md). It takes a PageViewer, too.
- The file only has a name and a size: [FileTile](../../FileTile/FileTile.md).
- A plan or one picture inside a page: [zoom](../../zoom.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `PageViewer.vue`, the props | to use it: skim | the props with their reasons |
| `pages.ts`, the types | with marks or pictures | `PageInfo`, `PageMark`, `MarkLink` |
| `PageBar.vue`, `PageSheet.vue`, `MarkLayer.vue`, `PageThumbs.vue`, `PagePaper.vue`, `find.ts`, `printing.ts` | only to change it | the tools; one page; what lies over it; the small pages; the paper; words; print |

Do not load:

| Skip | Why |
|------|-----|
| `PageViewer.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<script setup lang="ts">
import { useMarkLink } from '@/ui/blocks/PageViewer/pages'

const link = useMarkLink()
</script>
<template>
  <PageViewer :title="bill.name" :doc="bill.id" :pages="bill.pages" :marks="bill.places" :link="link" />
  <Field label="Total" v-bind="link.of('total')"><MoneyInput v-model="bill.total" name="total" /></Field>
</template>
```

It fills the height it is given and scrolls inside: give it, or the pane around it, one.

Where paper and fields do not fit beside each other, the paper stays at the top while the fields pass under it, and the
fields keep clear of it:

```css
@media (max-width: 48rem) {
  .paper { position: sticky; inset-block-start: 0; z-index: 1; block-size: 42dvh; }
  .fields * { scroll-margin-block: calc(42dvh + var(--ui-space-4)) var(--ui-space-4); }
}
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `pages` | `number \| PageInfo[]` | required | how many, when the slot draws them; or one entry each |
| `title` | `string` | required | what the document is called, the name of the whole |
| `doc` | `string \| number` | none | which document: with another one the first page comes up, fading in on the same paper. Another version of one paper keeps the `doc` and changes only what the slot or `pages` show: one stays at the place, the size and the words one is comparing |
| `opensAt` | `string` | none | the id of a mark, or the `data-mark` of an element on a drawn page: a document comes up with it in sight and as much above it as fits, until somebody goes elsewhere. For a low viewer over a form, which would show the letterhead |
| `marks` | `PageMark[]` | none | places and notes, see below |
| `link` | `MarkLink` | its own | from `useMarkLink()`, shared with what stands beside the pages |
| `found` | `string[]` | none | words that stand out without being looked for: what a search over many documents found in this one. Each where a word begins: "lease" does not light up in "please". A search of one's own takes their place |
| `from` | `string` | none | the `data-mark` the first `query` led to: of several places on a page the ring starts at this one. For a link out of a search over many documents |
| `searchable` | `boolean` | `false` | words can be looked for. Only for pages that are drawn: a picture has no words |
| `thumbnails` | `auto \| menu \| none` | `auto` | `auto`: a strip where the viewer is 52rem wide, and behind the page number everywhere. `menu`: only there |
| `main` | `boolean` | `false` | the page is about this document: the keys work wherever the focus is, and printing prints its pages alone |
| `file` | `{ name, size?, type?, href? }` | none | the file itself, shown with Download when `pages` is empty |
| `loading` | `boolean` | `false` | one empty sheet in its final size |
| `error` | `string` | none | why it could not be loaded; with a listener for `retry` there is a Button to try again |
| `page` | `number` | `1` | `v-model:page`, from 1; it follows the scroll |
| `zoom` | `auto \| width \| whole \| number` | `auto` | `v-model:zoom`; `auto` is the width, never past 100% |
| `asText` | `boolean` | `false` | `v-model:as-text`, with the slot `text`; a document without that slot shows its pages, and the next one with it is text again |
| `query` | `string` | `''` | `v-model:query`: set, the search is open with these words, at the first place |
| `placing` | `boolean` | `false` | `v-model:placing`: the next press on a page is the place of a note |

A page (`PageInfo`): `src` and `alt` of its picture, `width` and `height` at 100% in CSS pixels (A4 upright without
them), `label` in place of its number.

A mark (`PageMark`): `id`, `label`, and where it is. With `page` and `box` a rectangle in shares of the page, 0 to 1 from
the left upper corner, as text recognition answers. With `page` and `at` a pin: a note, with `sign` in it (its number
without one) and `done` once it is settled; it stands on its point with one corner, so what it is about stays free. With
neither, it is the element with `data-mark="<id>"` on a page the slot draws. Where the slot draws a page only when it is
`near`, give its `page`, too: that one is drawn as soon as its field has the focus, without it all of them. `quiet` marks
nothing until it is lit.

### PagePaper

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `page` | `PageInfo` | A4 | its picture or its size |
| `thumb` | `boolean` | `false` | only to be seen: nothing in it can be reached, and it is not read out |

As wide as its box. Without a picture its slot draws the page.

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `page` | `{ page, number, thumb, near }` | one page. `thumb` for the small one; `near` is true once it was in sight or a screen away, and on every page while somebody looks for words or prints: draw what is expensive only then |
| `text` | none | all of it as running text, in the size and colours of the application: how one reads a contract on a phone |
| `lead` | none | above the pages: a [Banner](../../Banner/Banner.md) "Version 3 of 4, not the current one" |
| `start` | none | before the tools, with the room they leave: the name of the document, the way to the next one |
| `tools` | none | at the end of the tools: Download, Note. Where the box is too narrow for all of them the zoom goes first, then the page number; two fingers and the keys still do it |

In a page `--pt` and `--mm` are a point and a millimetre of the paper: `font-size: calc(10 * var(--pt))` is ten points at
every size, in the thumbnail, too: an SVG in it that names a `clipPath` or a `pattern` needs an id from `useId()`, or two of them share the first one's. A page from a PDF library goes into the same slot, drawn at 100% of its box.

## Events

| Event | Payload | When |
|-------|---------|------|
| `mark` | `id` | a mark or a pin was pressed; a field that belongs to it has the focus already |
| `place` | `{ page, x, y }` | where the note goes, in shares of the page |
| `retry` | none | Try again after an `error` |
| `update:page`, `update:zoom`, `update:asText`, `update:query`, `update:placing` | the new value | the models |

The component exposes `go(page)`, `zoomTo(scale)` and `print(drawn?)`, see Gotchas.

## Marks and fields

`useMarkLink()` holds what is lit. `v-bind="link.of('total')"` goes on the [Field](../../Field/Field.md), the row or the
check: the pointer on it lights the place, the focus in it brings the place into sight. The pointer on the place lights
the field, a press puts the focus into it; once it has left, the place of the field with the focus is lit again. A finger that
comes near is near enough. `link.show('total')` is for a Button "Show on page". Each link knows only its own fields, so
two papers on one page may both have a "total".

A place that is asked for comes up near enough to be read: on a page that was made to fit a phone a figure is a line of
five pixels, so with `zoom` at `auto` a page below 60% grows out of the place, up to 100%, and stays there for the next one,
until another `doc` comes. A size that somebody chose is kept. Going from one found word to the next does the same.

## Keys

| Key | What |
|-----|------|
| Page Up, Page Down, arrows | scroll, with the focus in the pages |
| `[` `]` | the page before and after |
| `+` `-` `0` | larger, smaller, fit |
| Ctrl or Cmd F | with `searchable`: find in the document; Enter and Shift Enter go from place to place, Escape ends it. The page and the words around each are said aloud |
| arrows, Enter, Escape | while a note is put down: move by 1%, with Shift by 10%, put it there, leave it. The target comes along to another page |

They work while the focus is inside, with `main` everywhere on the page.

## Motion

The ring goes from mark to mark in `--ui-duration`, so the eye goes with it. A page up to two screens away is scrolled to in
the same time ([scroll](../../scroll.md)), further is simply there. A page that comes nearer grows out of the place that was asked for. Another document fades in on
the paper that stays, and its marks with it. A new pin grows by half.

## Agent

`role="group"` with the title; each page is a group "Page 2 of 3", the scrolling part a region. Marks are not in the
accessibility tree, for the fields beside them say the same; pins are Buttons "Note 1: Ask whether ...", and show the
note itself while the pointer or the focus is on them or after a tap.

## Gotchas

- Marks need their other side: somebody without a mouse reaches a place only through the field, the row or the pin.
- A mark is found again when the page changes, but a `box` belongs to one picture: new scan, new boxes. In "Text" only
  `data-mark` counts: `box` and `at` are places on a page, so a wish to see one of them (`link.show`) brings the pages back.
- A picture that does not load says so on its own page and offers to try again; `error` is for the whole document.
- From seven pages on, pages out of sight are not drawn (`content-visibility`); they still take part in the search.
- With `main` printing means the document: its pages, each on a sheet, without the application, its bar, its thumbnails
  and the marks, canvases with what stands on them. Behind a Button call `print()` of the component: it asks for all pages
  and waits for their pictures. Pages that are drawn after their slot, by a PDF library, are waited for with
  `print(() => allDrawn)`; the browser's own command cannot wait and prints what is there. When another document has come
  meanwhile, nothing is printed; when another viewer has come over it, this one still is. For the browser's command of several with `main` one is: that in the dialog on top. Without `main` the page around
  it is printed, and has to let go of its fixed height: `@media print { block-size: auto; overflow: visible }`. A `file`
  prints better by itself.
- The paper reads from left to right and stays white, whatever the application around it does, forced colours too. A
  document in Arabic or Hebrew sets `dir="rtl"` on what stands in the `page` slot. "Text" shows the words in the
  person's own colours.
