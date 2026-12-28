---
name: FileTile
tier: primitive
group: Files
line: One file as a row or a tile: picture or type, name, size, and what happens to it on its way
intent: [file, attachment, file card, file chip, thumbnail, file preview, document tile, attached file, download link, photo grid]
uses: [Button, Icon, ProgressBar, format]
livewire: false
status: ready
laws: [law-of-proximity, law-of-similarity]
---

# FileTile

One file: its picture, or its type where there is none, its name and its size. In a list or a message it is a row,
in a grid a tile. The whole of it opens the file; other actions lie on top. It also shows a file that is on its way
up, being checked or refused, in the same height, so nothing moves when it is there.

## When to use it

- Files that belong to a message, a ticket, an order.
- A grid of pictures and papers of a job.

## Use something else when

- People add files here: [FileUpload](../blocks/FileUpload/FileUpload.md), which shows its list with this.
- A grid of pictures and papers that opens one large: [Lightbox](../blocks/Lightbox/Lightbox.md), with these as its
  tiles.
- The document itself, large, with its pages: [PageViewer](../blocks/PageViewer/PageViewer.md).
- Many files to sort, filter and tick: a [Table](../Table/Table.md) with the name, who and when.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `file.ts` | when you check, name or cut files yourself | `kindOf`, `accepts`, `typeNames`, `splitName`, `usePictures` |
| `FileName.vue` | the name of a file in a place of your own | one line cut in its middle, or `:lines="2"` |
| `FileSheet.vue` | a file without a picture in a small place of your own | its type on a sheet of paper, as wide as you make it |
| `FileFace.vue` | where a file would be shown and there is nothing to show | what it is, why, and Download |
| `FileTile.vue` | only to change it | the row and the tile |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `FileTile.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<FileTile v-for="file in message.files" :key="file.id" :name="file.name" :size="file.size" :src="file.thumbnail" @open="shown = file.id" />
<FileTile name="profile-1905-rev-C.dwg" :size="921600" :href="url" download />
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `name` | `string` | required | with its extension. A long one takes a second line; when two are not enough it is cut in its middle, so the number, date or version at its end stays. All of it stands there on a touch screen and while it or one of its actions has the focus of the keyboard; for a mouse a tooltip of the browser has it |
| `size` | `number` | none | bytes |
| `type` | `string` | none | the MIME type, for a name without an extension |
| `src` | `string` | none | a small picture of it, of a file no browser can draw as well. When it does not load, the type stands there |
| `detail` | `string` | the size | the second line: who sent it and when |
| `shape` | `row \| tile` | `row` | |
| `ratio` | `string` | `4 / 3` | the proportions of the picture in a tile; `auto` leaves a picture its own |
| `bare` | `boolean` | `false` | a row without its box, for a list that has lines of its own |
| `state` | `waiting \| sending \| checking \| done` | none | what happens to it now |
| `progress` | `number` | none | 0 to 1 while `sending`. Without it the bar says that nobody can tell |
| `error` | `string` | none | why it is not there, and what to do: "Larger than 25 MB. Choose a smaller file." |
| `current` | `boolean` | `false` | it is the one shown beside the list: it lies on the ground of what is chosen. A ring is only ever the focus |
| `to` | `RouteLocationRaw` | none | a page of the application |
| `href` | `string` | none | the file itself, in a new tab |
| `download` | `boolean` | `false` | with `href`: saves it under its name. A row then has the sign for it at its end, and its control is called "Download plan.pdf" |

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | `MouseEvent` | it was pressed. With `href` as well a plain press only tells this, and the link serves Ctrl, Cmd and the middle button. With `to` both happen: leave one of them out. Without a listener, `to` and `href` it is no control and only shown |

### FileFace

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `name`, `size`, `type` | as above | | what it is |
| `href` | `string` | none | a Button to save it |
| `why` | `string` | "No preview for this kind of file." | why nothing is shown |

Its slot takes another Button beside Download.

## Slots

| Slot | Content |
|------|---------|
| `picture` | in place of `src`: a page drawn small |
| `detail` | in place of `detail` |
| `actions` | small ghost Buttons or a Menu, at the end of a row, over the corner of a tile on a ground of their own. Name them with the file, and with its date where two may have one name |

## Motion

The bar grows from the old share to the new one. Nothing else moves; in a list of its own the rows use `ui-list`.

## Agent

The name is the control: a button, or a link with the file's address. Actions are Buttons with the file in their
names, "Remove plan.pdf". `data-state` on the root says `sending`, `failed` and so on. The second line describes the control (`aria-describedby`). The control of the one shown has `aria-current`, the root `data-current`.

## Gotchas

- The way up is told once in words, "1.5 MB of 2.5 MB", and once by the bar. The percentage is the bar's value.
- At 100% the server has not answered yet: the row then says "Sent, saving" and the bar gives no share.
- HEIC and TIFF pictures are drawn by hardly any browser. Give the small JPEG the server made of one as `src`; a `src` that
  cannot be drawn gives way to the type.
- `usePictures(files, shown)` makes addresses for files that lie in the memory of the page and lets one go when its key is
  in neither list. Pass the keys of the rows that still show it. An address
  made by hand with `URL.createObjectURL` holds the whole file until the page is closed.
