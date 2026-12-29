---
name: Lightbox
tier: block
group: Files
line: A picture, a page or a file large over the page, and the way to the next
intent: [lightbox, image viewer, photo viewer, gallery, image gallery, picture preview, quick look, file preview, attachments viewer, enlarge image]
uses: [Button, FileTile, focus, format, Icon, modal, shortcuts, swipe, tempo, zoom]
livewire: false
status: ready
laws: [jakobs-law, law-of-proximity, doherty-threshold]
---

# Lightbox

Shows one file of several large, over the page it belongs to. A picture grows out of its tile and goes back into the tile
of the one that was shown last. One zooms, pulls, and goes on with arrows, a swipe or the strip below. It is dark in
both themes, so that only the picture has a colour. What is known about the file stands beside it.

## When to use it

- Pictures and papers of a ticket, a message, a job, seen one after the other.
- Checking pictures: what is in it, who took it, and a Button to use it or take it away.

## Use something else when

- One document beside its fields: [PageViewer](../PageViewer/PageViewer.md) in the page. Inside this one it shows a
  document among pictures.
- A record with its fields: [DetailDrawer](../DetailDrawer/DetailDrawer.md).
- A plan or a picture that stands in the page and is looked at closely: [zoom](../../zoom.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Lightbox.vue`, `LightboxItem` | to use it: skim | the fields of an item |
| `flight.ts` | only to change it | how it grows out of its tile |
| the card of [FileTile](../../FileTile/FileTile.md) | for the tiles | what stands on the page |

Do not load:

| Skip | Why |
|------|-----|
| `Lightbox.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<FileTile v-for="file in files" :key="file.id" shape="tile" :name="file.name" :src="file.thumb" :data-lightbox="file.id" @open="shown = file.id" />
<Lightbox v-model="shown" :items="files" label="Files of job 2214" />
```

`data-lightbox="<id>"` on the tile is all it needs to find it. Without one, or with the tile out of sight, it fades.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `modelValue` | `string` | none | `v-model`: the `id` of the one that is shown, undefined while closed |
| `items` | `LightboxItem[]` | required | in the order of the page. When the one that is shown leaves the list, also in place, the next one moves up |
| `label` | `string` | required | what they are together: "Pictures of job 2214" |

An item: `id`, `name`, and for a picture `src`, one a browser draws, and `alt`. `thumb` is a small one, for the strip and until the large one is
there. `width` and `height` at 100%, where the server knows them, say its size before it is loaded. `size` in bytes,
`type`, and `href` for a Button to save it.

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:modelValue` | `string \| undefined` | the next one, or closed |

## Slots

| Slot | Props | Content |
|------|-------|---------|
| `item` | `{ item, details }` | an item without `src`: a PageViewer, a film. `details` says that `aside` is open: a warning that stands there is only said over the page while it is not. Where it draws nothing (`v-if` for the one kind you know), its type, its name, its size and Download stand there |
| `thumb` | `{ item }` | in the strip, for one without a picture: `<PagePaper thumb>` with its first page. Without it, or where it draws nothing, the type stands there |
| `aside` | `{ item }` | beside it, below it on a phone: who, when, what can be done. Open from 64rem on, else behind Details |
| `actions` | `{ item, details }` | ghost Buttons at the top, before Download. What `aside` offers, too, stands here only while `details` is false |

## Keys

| Key | What |
|-----|------|
| Left, Right | the one before, the next one; the other way round where one reads from right to left. While the picture, or the page of a document that has the focus, is larger than its place they move it. In the strip, which is one stop for Tab, they go on always |
| `+` `-` `0` | larger, smaller, the whole picture |
| Escape | closes; the focus goes to the tile of the one that was shown last |

A press on the dark ground beside the picture closes; at the sides the whole height is the step to the one before and
after. A double click or two taps go to 100% where one pointed, and back. Ctrl or Cmd with the wheel and a pinch zoom, a
mouse pulls. On a phone a swipe to the side goes on, one down closes, a second finger makes it a pinch; the strip
below and the two Buttons on the picture do the same with taps. On a phone on its side the steps stand beside the picture and the strip goes.

## Motion

It grows out of the tile in `--ui-duration`, with the part the tile cuts off coming into sight, and goes back in
`--ui-duration-fast`; the page fades behind it. The next one comes from its side. With reduced motion all of it fades.

## Agent

A modal dialog with `label` as its name. The strip is a list of Buttons with the names of the files, the shown one has
`aria-current`; name and position are said aloud when they change, and that a picture did not load.

## Gotchas

- Put it once beside the list, not one into each tile.
- Its slots are on the page only while it is open: a document in it starts at its first page each time.
- HEIC and TIFF are drawn by hardly any browser: give the JPEG the server made of one as `src`, the original as `href`. Without `src`
  the name and Download stand there; when it does not load, Retry, too, unless `src` is the original itself.
- An `id` that is not in `items` opens nothing, and closes what is open: nobody saves the file before by mistake. When its file comes later, of a link while the list loads, it opens then.
- Two lists on one page may have the same file: the picture flies back, and the focus goes, into the list it was opened from.
- Keys of a piece in the slot work, too: a PageViewer with `main` turns its pages with `[` and `]`.
