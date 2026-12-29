---
name: FileUpload
tier: block
group: Files
line: Drop, paste, choose or photograph files; progress, Cancel and Retry for each
intent: [drag and drop upload, retry all, attachments, file picker, file upload, upload files, dropzone, upload progress, document upload, image upload, drop overlay, paste screenshot, camera, cancel upload]
uses: [Button, changed, Dialog, Field, fileDrop, FileTile, focus, format, Icon, modal, ProgressBar, rows, Skeleton, submit, Toast, undo]
livewire: true
status: ready
laws: [doherty-threshold, goal-gradient-effect, paradox-of-the-active-user]
---

# FileUpload

A place for files and the list of them. Files are dropped, on the place or anywhere in the window, pasted, chosen, or
photographed on a phone. What cannot be taken says why before anything is sent. Three go up at a time; each shows its
share and can be stopped, tried again or taken away, and goes on by itself when a lost connection is back. Above two or
more a line says how all of them stand and how it ended: "9 of 12 uploaded, 2 failed, 1 not added", with one Retry for
those that failed.

## When to use it

- Attachments, documents or a picture, with limits for type, size and number.
- With `files` as a live read the list is live: a file a colleague adds appears in it too.
- `DropOverlay` alone, for a page that has a list of its own: files dropped anywhere go where it says.

## Use something else when

- Files go along with a message: [Composer](../Composer/Composer.md).
- Images inside a text: [Markdown](../Markdown/Markdown.md).
- What the server does with a file afterwards: [JobProgress](../JobProgress/JobProgress.md).
- Files are only shown: [FileTile](../../FileTile/FileTile.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `FileUpload.vue` | to use it: skim | the props with their reasons |
| `useUploads.ts` | for uploads without this list: read the types | the same engine for a list of your own |
| `uploads.ts`, `FileDropzone.vue`, `DropOverlay.vue` | only to change it | the merging of both lists; the place; the overlay. Drag, drop and paste are [fileDrop](../../fileDrop.md) |
| the card of `FileTile` | when changing a row | what a row can show |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `FileUpload.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<script setup lang="ts">
import { calls, live, uploads } from '@/api/api'
import FileUpload from '@/ui/blocks/FileUpload/FileUpload.vue'
</script>

<template>
  <FileUpload name="files" :upload="uploads.uploadFile" :files="live.files" :remove="calls.deleteFile" :max-size="10 * 1024 * 1024" />
</template>
```

A project made with `start` has these three in `src/mock/data.ts`; there an upload takes 10 MB unless it names a `maximum`. The files of one record take what
its data has to know as well, a parameter of the upload, a field of the row and a filter, none of which a new project has: `:key="jobId" :params="{ jobId }" :filter="ofJob(jobId)"`, where `ofJob` builds the filter document.
With a call of yours that brings a file back, `:restore="calls.restoreFile"`, removing asks nothing and offers Undo.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `name` | `string` | required | the file input's `name` |
| `upload` | `UploadTarget \| SendFile` | required | the descriptor `uploads.uploadFile`, or a function that sends one file, see "Without livewire" |
| `params` | `Params` | `{}` | the upload's parameters, `{ customerId }`. A file goes up with those of the moment it was picked |
| `files` | `LiveTarget \| readonly Row[]` | none | the files that are there: a live read, or rows the page holds. A live read is read once, its first page alone: it has to hold every file of the record |
| `filter` | `unknown` | none | the filter document of the live read; read once |
| `accept` | `readonly string[]` | those of the descriptor | as in an input: `application/pdf`, `image/*`, `.dwg`. An empty list takes everything |
| `maxSize` | `number` | none | bytes per file |
| `maxFiles` | `number` | none | files in the list. `1` makes the picker single, and a new pick replaces the file. When a larger list is full, the place goes |
| `remove` | `MutationTarget \| (id) => Promise` | none | takes a file away that is there; without it those stay. It asks first, by the name of the file |
| `restore` | `MutationTarget \| (id) => Promise` | none | the way back from `remove`: then nothing is asked and a toast offers Undo. Needs `provideUndo()` ([undo](../../undo.md)) and the [Toast](../../Toast/Toast.md) host |
| `shape` | `zone \| line \| button` | by itself | `zone` while there is no file, `line` above a list; `button` for a toolbar |
| `label` | `string` | "Choose files" | in place of it: "Import price list" |
| `anywhere` | `boolean \| string` | `false` | the whole window takes files, and an overlay says so with this sentence |
| `disabled` | `boolean` | `false` | shown, takes nothing |
| `statusLabels` | `Record<string, string>` | none | the server's words for a state: `{ scanning: 'Looking for viruses' }`; else "Being checked" |

`Row` is any `{ id, name, size, status?, type?, createdAt?, url?, thumbnail? }`. A `status` other than `ready` is said, the
normal case is not. In a [Field](../../Field/Field.md) it takes the label, the hint, the error and `required` from it.

### DropOverlay

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | "Drop to upload 2 files" | where they go: "Drop to add to Contracts / Leases" |
| `accept` | `readonly string[]` | none | says what is taken, and refuses other types while they are still held, where the browser tells |
| `maxSize` | `number` | none | only said |
| `paste` | `boolean` | `true` | pasted files too |
| `disabled` | `boolean` | `false` | |

Its `@files="(files, unread) => ..."` answers the files that were let go or pasted, not checked yet, and the names of
those in a folder that the browser could not open: pass both to `add`, or say that they are missing. What is pasted goes to
it when the focus is in the element it stands in, too.

## Events

| Event | Payload | When |
|-------|---------|------|
| `uploaded` | `Response` | one file is there; the server's answer |
| `removed` | `string` | one that was there is gone, by its `id`: its X, or the next one took its place. A form that keeps the ids itself adds with `uploaded` and takes away with this |
| `busy` | `boolean` | the first one started, the last one ended: a form waits with Send. One that failed or waits for the connection is not busy: a form that needs every file counts `uploaded`, too |
| `open` | `Row` | a file that is there was pressed. Without a listener a file with a `url` is a link to it |

The component exposes `add(files, unread?)`: it checks and sends, as a drop does; `unread` are names that stand in the list as missing.

## With livewire

- Every file goes up as `client.upload(upload, params, file, { multipart: true, filename, idempotencyKey, signal, onProgress })`.
  A multipart body carries the file name to the handler; a raw body would lose it.
- The share is of the bytes sent, from `onProgress`. The runtime cannot tell under bun or Node, with `credentials: 'omit'` and
  with a `fetch` of the application: then the bar gives no share.
- Until its answer is in, a file shows as its own row, then as the server's row of the answer's `id`, in the same place. The
  server pushes that row before the answer: a new row with the file's name and size is hidden until then.
- This page's files stay on top, the last pick first, in the order they were picked. The others follow in the server's order; a
  reload shows all in that order.
- Every try of one file sends the same Idempotency-Key, so a file whose answer was lost is not stored twice, on a server
  that keeps the keys. A new pick of the same file is a new upload.

- While the read has not answered, placeholders stand for the rows; when it fails, that is said with Retry. No file is
  shown as "there is nothing" before the server said so.

## Without livewire

`upload` as a function sends one file and answers what the server said, with its `id`. The block still imports `@/api/runtime` and `@/api/vue`: an app
without them takes `node copy.mjs mock-server` along.

```ts
import type { SendFile } from '@/ui/blocks/FileUpload/useUploads'

const send: SendFile<{ id: string }> = async (file, { signal, onProgress }) => {
  const { id, url } = await signedAddress(file.name, file.type)
  await put(url, file, { signal, onProgress }) // XMLHttpRequest: fetch does not report progress
  return { id }
}
```

## Keys

| Key | What |
|-----|------|
| Enter, Space | on the place: opens the picker |
| Ctrl or Cmd V | takes a copied file or a screenshot, unless a field holds the focus and text was copied. It goes to the place that has the focus, else to the one with `anywhere`, else to the only one on the page |

## Motion

While files are over the window the place gets the accent and its sign rises by 4 px; the overlay fades in 120 ms. A row the
person added or took away comes, goes and lets the others and what stands under them close up (`ui-list`, [rows](../../rows.md)); one that a colleague added is simply there.
The line above them keeps its place when the last file is up, so nothing moves under the pointer.

## Agent

The file input carries `name`; a driver sets files on it (Playwright `setInputFiles`). Buttons name the file: "Cancel plan.pdf",
"Retry plan.pdf" with `data-action` = the upload's name, "Remove plan.pdf" with that of the remove call. `data-state` on
each `.ui-file` says `waiting`, `sending`, `checking`, `failed`, and `done` for two seconds; a file that is there has none. The answer of the server is `@uploaded`.

## Accessibility

A press on Cancel or Remove moves the focus to the same Button of the next row, Retry to the row itself. A polite
line says when all are there, how many were not added, and which one failed and why; the percentage of each is on its bar. Retry for all of them
moves the focus to the line that counts them.

## Gotchas

- `accept` and `maxSize` spare a person the wait; the server checks again. Its refusal with field errors shows its reason
  and offers no Retry: the same bytes would be refused again.
- X asks only for a file that was there before. What is on its way, was refused or came in this visit goes at once: the
  person still has it, and a press meant for Cancel is no other answer when the file has just arrived. A file that is
  picked again, and that the server answers with the `id` it had, was there before; so may be any that was picked while
  the live read had not answered, so that one asks, too.
- A file that was refused stays in the list, and in the count, until X takes it away or one of the same name comes with
  another ending: the photograph as a JPG. So does one of a dropped folder that the browser could not open.
- Files there was no room for are named above the list and count as missing until somebody closes that line or picks them again.
- With `maxFiles` 1 the last choice counts: an earlier one that is there, failed or waits for the connection gives way. One on its way does not: cancel it first.
- More than 13 files show the first twelve and "Show 188 more". A live read answers at most the resource's MaximumLimit; how
  many lie behind that is said under the list. For more give the page a [SearchTable](../SearchTable/SearchTable.md).
- With `maxFiles` 1 the old file goes only once the new one is there, through `remove` when given, else only from the list.
  Only the one it was picked for: what a colleague has put there meanwhile stays, and Retry says so.
- A retry starts from byte 0, and a file that waits for one stays in memory.
- A file goes on when the person moves to another page of the application, waits there for a lost connection too, and the
  browser asks before the tab is closed. One that fails there says so in a toast with Retry, a toast for each place, so the application needs the
  [Toast](../../Toast/Toast.md) host. Only a list from the server shows the files when the person comes back.
- `filter` is read once and rows of another record are not told from its own: give the block a `:key` with the record.
- A file of this visit goes from the list when it has been in `files` and is not any more: a colleague removed it.
- A multipart part is held in the server's memory up to the upload's `MaximumBytes`: fine for papers and pictures, not for films.
- Several places on one page: a file dropped on one goes there, a file dropped beside them to the one with `anywhere`,
  and to none without it. A place is its zone and its list. One that is turned off or full takes nothing, and passes nothing on to another. A place that takes none of the dragged types does not offer itself. Under an open dialog only places in that dialog take files.
- On touch screens nobody drops: the place is a button, and one beside it opens the camera when pictures are taken.
