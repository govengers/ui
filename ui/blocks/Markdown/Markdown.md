---
name: Markdown
tier: block
group: Input
line: Formatted text: a safe viewer and an editor
intent: [rich text, comment box, mention, task list, callout, quote reply, markdown, render markdown, markdown editor, description editor, paste image, paste table, at mention, code block]
uses: [Button, CopyButton, Field, fileDrop, Icon, Menu, Tabs, format, listbox, place, shortcuts]
livewire: true
status: ready
laws: [jakobs-law, postels-law, aesthetic-usability-effect]
---

# Markdown

`MarkdownView` shows GitHub-flavoured markdown: headings that fit under the page's own, tables that scroll
in their place, code with a copy button, tasks that can be ticked, notes and warnings, pictures that open
large, links that say where they lead.
`MarkdownEditor` is one box to write it in, with tools, a preview of the same height, pictures, tables out
of a spreadsheet and people after an `@`. Two dependencies: `marked` renders, `dompurify` sanitises.

## When to use it

- Text with headings, lists, code or images: a comment, a description, an assistant's answer.
- `MarkdownView` shows text from anyone; raw HTML and images from foreign hosts stay out.

## Use something else when

- A notice of the page itself: [Banner](../../Banner/Banner.md).
- Plain text: [Textarea](../../Textarea/Textarea.md).
- What was said and done to a record, with the comments: [Activity](../Activity/Activity.md), which takes a
  `MarkdownView` for the text.
- Files that are not part of the text: [FileUpload](../FileUpload/FileUpload.md).
- A conversation with the assistant: [AgentDock](../AgentDock/AgentDock.md), which shows its answers
  with this viewer.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `MarkdownView.vue`, `markdown.ts` | to render markdown | the renderer and its safety rules |
| `finish.ts`, `tail.ts`, `tasks.ts`, `markdown.css` | only when changing the viewer | copy and tick, a text while it is written, `setTask`, the look |
| `MarkdownEditor.vue` | to edit markdown | the box |
| `editing.ts`, `paste.ts`, `pictures.ts`, `mentions.ts`, `caret.ts` | only when changing the editor | text logic without a DOM, what a paste becomes, uploads, the `@`, where a letter stands |
| the cards of `Button`, `CopyButton`, `Field`, `Menu`, `Tabs` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Markdown.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

Copy: `MarkdownView` alone needs `MarkdownView.vue`, `markdown.ts`, `markdown.css`, `finish.ts`, `tail.ts`
and `tasks.ts`; `bun add marked dompurify`.

## MarkdownView

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `source` | `string` | required | the markdown; a prop, never a slot |
| `headingLevel` | `1 \| 2 \| 3 \| 4 \| 5 \| 6` | `3` | the level the highest heading of the text takes, one under the heading it stands under; its size stays. No level is left out, also where the text leaves one out |
| `names` | `Record<string, string>` | none | who is meant by an `@`: `{ ada: 'Ada Winterfeld' }`; an `@` that is not in it stays as it is, and one inside a word (`git@ada:archive`) means nobody |
| `streaming` | `boolean` | `false` | the text is still being written: what is open at its end is closed, half a link shows its words, a table comes row by row, each once it is whole, and a command can be copied once its last line is there. No mark flashes by; the root says `aria-busy` |
| `editable` | `boolean` | `false` | its tasks can be ticked |
| `enlarge` | `boolean` | `false` | each picture stands in a button that opens it, with its sign in the corner on touch and under the pointer; not one that is a link |

| Event | Payload | When |
|-------|---------|------|
| `task` | `index: number, done: boolean` | a task was pressed; `text = setTask(text, index, done)` of `tasks.ts` writes it down. The box shows what the text says, so nothing changes until you do |
| `picture` | `id: string, pictures: MarkdownPicture[]` | a picture was pressed. The list are the `items` of a [Lightbox](../Lightbox/Lightbox.md), the id its `v-model`; it grows out of the picture and goes back into it |

`countTasks(text)` answers `{ done, total }` for "2 of 5" beside a title. Both ask the parser what a task is, so
the one that is ticked is always the one that was pressed.

A quote that begins with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` on a line of its own is a
note, as on GitHub: a sign, the word in the reader's language, a quiet ground. Only the last three have a colour.

Safety: raw HTML in the source is shown as text, never parsed; DOMPurify drops script URLs and
event handlers; images load only from the page's own origin (relative or absolute, judged by the
URL the browser resolves, so `\`, tabs, control characters or character references hide no host), `blob:` and
raster `data:image/` URLs (no SVG): markdown someone else wrote (a user, an agent that read a
hostile page) cannot make the reader's browser call a foreign host. Other images show their words and
the host. A storage or CDN host is named in `MarkdownView.vue`:
`createMarkdownRenderer(window, { imageHosts: ['https://files.example'] })`. A link to another origin has a
mark, its host as the title, whatever title its author gave it, and `target="_blank" rel="noopener noreferrer nofollow"`; when its words name
another address than it leads to, the real host stands behind it.

## MarkdownEditor

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `v-model` | `string` | `''` | the markdown |
| `name` | `string` | required | the textarea's name (D23) |
| `rows` | `number` | `6`, `sm` 2 | starting height; it grows with the text, up to 60 % of the screen |
| `size` | `sm \| md` | `md` | `sm`: for a reply; the tools, the preview and `actions` in one row under the text |
| `placeholder` | `string` | none | |
| `disabled` | `boolean` | `false` | |
| `limit` | `number` | none | most characters: counted in the Field, nothing is cut off |
| `upload` | `UploadTarget<Params, Response, string> \| SendPicture<Response>` | none | e.g. `uploads.uploadFile`, whose `image/*` content types switch images on, or `(file, { signal, onProgress }) => Promise` for png, jpeg, gif and webp |
| `uploadParams` | `Params` | `{}` | the upload's parameters |
| `imageUrl` | `(response) => string` | none | the URL an uploaded image is shown from; required, unless `upload` is a function that answers the URL |
| `maxSize` | `number` | none | bytes per image; larger ones are said in the foot |
| `mentions` | `(query) => MentionOption[] \| Promise<MentionOption[]>` | none | suggestions for the text after `@`: `{ value, label, hint? }`; `value` is inserted; a rejection shows none |
| `names` | `Record<string, string>` | none | who is meant by an `@` that stands in the text already, for the preview |

| Event | Payload | When |
|-------|---------|------|
| `uploading` | `pending: number` | an image starts, ends or is cancelled; while `pending > 0` the text does not hold it yet, so let Save wait |
| `submit` | none | Ctrl or Cmd with Enter |

| Slot | Content |
|------|---------|
| `actions` | the buttons that send the text, at the end of the box: a primary Button of size `sm` |

It exposes `focus()` and `quote(text)`, which puts what somebody else wrote under the text as a quote, the caret
below it: a Quote button beside each comment. Attributes (`aria-label`, `data-*`) land on the textarea, `class` and `style` on the
box; inside a `Field` the label and hint reach the textarea.

## Keys

| Keys | What it does |
|------|--------------|
| Ctrl or Cmd+B, +I | bold, italic; again, they take it off. Over several lines each line gets its own marks, behind its dot or box |
| Enter | in a list the next item, numbers count up, a task starts open; in an empty item it ends the list |
| Tab, Shift+Tab | in a list one level deeper, under the item above, or back; where there is nothing to do they leave the field |
| Ctrl or Cmd+Enter | sends: `submit` |
| Alt+F10 | to the tools; there the arrows, Home and End walk, Escape goes back to the text |
| Arrow Up, Arrow Down, Enter, Tab, Escape | with suggestions open: choose, take, close. With Ctrl, Cmd, Alt or Shift they are the keys above |

Ctrl or Cmd+K is left to the command palette. The tools are one stop of the Tab key, after the text.

## Motion

Nothing moves when a text changes or grows, only the end of it is drawn again. The list of people grows out
of the `@`; the mark under Write and Preview slides, and the box is as high as before; only pictures in the preview make it higher,
up to 60 % of the screen, and then it scrolls.

## With livewire

`MarkdownEditor` uploads through the provided pair's `Client.upload` (multipart with the file name), like
`FileUpload`, one image after the other. Without `upload`, or with a function, it needs no pair. The foot names it, says how far it is and can cancel it; when it is
there it stands on a line of its own where it was put in, however much was written meanwhile. Once `upload`
is set every file drop is the editor's: files of another type are named in the foot, never opened by the
browser in the tab, which would lose the text. What was refused stays named until it is closed or the next file
comes; what was lost on the way stays with a Retry, however much is typed: the text would go out without it. Sent again it
stands where it was put in first. Mentions are the page's: a `connection.query` on its users
read, a filter of a cached list.

## Agent

The textarea is the field named by `name`; the tools are a `toolbar` of named buttons ("Bold",
"Insert image") that say with `aria-pressed` what is on at the caret; Write and Preview is a tab list named
"Editor mode".

## Gotchas

- A paste: cells out of a spreadsheet or a web page become a table with figures on the right, a cell over several rows
  said in each of them; an address
  over selected words becomes a link; images are uploaded; everything else stays plain text.
- A column whose cells are all numbers or amounts stands on the right without `--:`. A column wraps once its head or
  one of its cells is over 28 characters, and is then at least that wide. In a pane or on a phone the columns stand closer and
  every column of words wraps, while a date, a number and a name to press stay on one line. A table that is still too wide
  scrolls, and takes the focus then.
- Where the box has no room for all tools (and always in `sm`) bold, italic, link and list stand in the row, or as
  many of them as there is room for beside `actions`; the others are behind "More formatting".
- A text the page puts in from outside is another text: pictures that are still on their way are dropped and named
  as missing, never put into it, also when an earlier text comes back. Give the editor a `key` per record. One that is
  taken off the page stops them all and says `uploading` 0.
- Edits go through `document.execCommand('insertText')` so Ctrl+Z undoes them; where the
  browser refuses, the edit is applied without undo history. An image that arrives while the person is
  somewhere else is put in without it, too.
- The renderer is bound to `window` once per app; under SSR (no `window`) or a window without a
  working DOM it shows the escaped text, never unsanitised HTML (`createMarkdownRenderer` in
  `markdown.ts` takes any window, or none).
- Show a text nobody can change any more with `MarkdownView`: a disabled editor shows its asterisks.
- There are no footnotes, no formulas and no diagrams: their source stands there as text.
- Code is not coloured, and runs from left to right in every language. `createMarkdownRenderer(window, { highlight: (code, language) => html })` is the
  place for a highlighter; its HTML is sanitised with the rest.
- Paragraphs, headings, lists and quotes stop at `--ui-measure` (65ch, about 70 characters); code, tables
  and pictures take the full width. A narrower container wins.
- Test sanitising under jsdom, not happy-dom: happy-dom let `javascript:` links through
  DOMPurify in this repository's first test run.
