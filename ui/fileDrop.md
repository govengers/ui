---
name: fileDrop
tier: primitive
group: Modules
line: Files dropped from the computer or pasted reach the place that takes them, and never open in the tab
intent: [drop files, file drop, drag files into the page, paste a screenshot, paste image, dropzone behaviour, folder upload]
uses: [modal]
livewire: false
status: ready
laws: [postels-law, fittss-law]
---

# fileDrop

One set of listeners for the whole page. Every place that takes files knows when some are over the window, the one
under the pointer gets them, and a file let go beside all of them is caught: the browser would leave the page and open
it, with everything that was typed. A single file, `ui/fileDrop.ts`; `FileUpload`, `Composer` and `MarkdownEditor` use it.

## When to use it

- A piece of your own that takes files on a part of the page.

## Use something else when

- Files are uploaded and listed: [FileUpload](blocks/FileUpload/FileUpload.md). Its `DropOverlay` takes them on the whole page.
- Files go along with a message: `attach` of [Composer](blocks/Composer/Composer.md).
- Pictures go into a text: `upload` of [MarkdownEditor](blocks/Markdown/Markdown.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `fileDrop.ts` | to use it: skim; to change it: read | the behaviour |

Do not load:

| Skip | Why |
|------|-----|
| `fileDrop.test.ts` | tests are not copied and not needed to use it |

## useFileDrop

`const { near, over, dragged } = useFileDrop({ take, zone, ... }, root?)`, in the setup of a component; it ends with it.

| Option | Type | Notes |
|--------|------|-------|
| `take` | `(files, unread) => void` | the files, those out of folders too. `unread` are the names of what the browser could not open: say that they are missing |
| `zone` | element, ref or getter | what a file has to be dropped on |
| `anywhere` | `boolean` | the whole window takes it, unless another place lies under the pointer |
| `paste` | `boolean` | pasted files come here: while the focus is in it, with `anywhere`, or when it is the only place on the page |
| `disabled` | `boolean` | it takes nothing now |
| `fits` | `(types) => boolean` | whether it takes at least one of the dragged types; a type can be empty, for not known |

`near`: files are over the window and this place would take them. `over`: let go now, they are here. `dragged`: how many and of
which types, where the browser says so before. `root` is all that belongs to the place, for the focus and for a dialog around it;
the zone without it.

## Gotchas

- Under an open dialog only places in that dialog take files.
- Copied cells of a spreadsheet bring a picture of themselves: in a field they stay text.
- A picture from the clipboard is always called "image.png": it gets the time as its name.
- Nothing is checked, neither type nor size: that is the place's own.
- Nobody drops on a touch screen: keep a button that chooses files.
