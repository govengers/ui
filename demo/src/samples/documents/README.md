# Aktenried: the archive of a cold storage company

683 documents that open as drawn pages, a desk that decides what waits, and the rules a paper archive
runs by. `index.ts` puts it together; this page says where a new view finds what it needs. Which view shows
which pattern of the collection: `../documents.md`.

## Where things live

| Folder | What | A view asks it for |
|--------|------|--------------------|
| `model/` | the rows as types, people, companies, folders, the fields of a document, days | `types.ts`, `askedFields`, `pathText`, `partnerOf`, `me` |
| `papers/` | what is printed, as data | `sheetsOf(paper)`: the pages; `textOf(paper)`: their blocks with page and id |
| `seed/` | the 683 documents, routes, shares, searches | nothing: it is the server's |
| `rules/` | keeping, approving, comparing, checking, finding, which version counts, what a folder is missing; pure functions | `whyKept`, `changesBetween`, `passagesOf`, `stepsOfInvoice`, `stillInForce`, `missingIn` |
| `world/` | the server: tables, reads, calls, uploads, refusals | `live.<read>`, `calls.<name>`, `uploads.uploadDocument`, the types of what they answer |
| `sheets/` | one component for each kind of page, each sender with its own letterhead | `Sheet.vue`: one page at any width, `marked`, `pointed` |
| `parts/` | what several views share | below |
| `messages/` | one file for each view, English and German side by side | `messages/index.ts` lists them |
| `desk/` | what waits for a decision, one after the other: the pile, the page, the answer | `DeskView.vue` puts the three beside each other, `useDesk.ts` says what comes next, `useDecisions.ts` what can be done |
| `library/` | the folders, what lies in one as a list or as pages, and one document in small; carried by hand, by M or by a menu | `folderPlace(id)` in `address.ts`; `standing(document, t)` in `facts.ts`: how it stands, where that is not the normal case |
| `search/` | every word on every page, and the searches somebody keeps | `searchPlace({ query, where })` in `address.ts`: a search is an address; `placeOf(passage, query)` in `excerpt.ts`: where the document opens |
| `document/` | one document: pages, details, versions, approval, activity | `documentAt(id, { tab, version, note, find, page })` in `address.ts`: the way to it, or to a place in it |
| `compare/` | two versions against each other | the route `compare` with `from` and `to` |
| `approvals/` | who has what and since when | `AskDialog.vue`: asking for an approval, of one `document` or of one that is chosen in it |
| `retention/` | what may go, what stays, the proof | how something is done that has no way back: `DestroyDialog.vue` asks, `useCommand().runForGood()` does it, `Destruction.vue` shows the proof being written |
| `sharing/` | links for people outside, and the page they see (`/s/<token>`) | `ShareDialog.vue`: makes a link, for the `documents` it is given or those chosen in it |
| `shell/` | the frame: areas with their counts, search, bell, menu | `frame.ts`: `covered` while something fills a phone and the areas make room, `useHome()` for the area a document belongs to |

## State and commands

- **Reading.** `useLive(live.desk)`, `useLive(live.document, () => ({ id }))`, `useLiveList(live.documents, ...)`.
  Whatever is computed (counts, what is due, whose turn it is) is computed by the read in `world/reads.ts` and
  arrives again after every change. A view adds up nothing.
- **Changing.** `useCommand().run({ text, link, undone, call, params, body })`: sends one call, says what happened in a
  toast with Undo, `link` makes words of it lead there, `undone` is what an undo says. A refusal becomes its sentence;
  inside a form: `onFailure: 'throw'` and `useSubmit` around it.
- **Telling somebody.** `tell(context, { by, what, about, route })` in `world/news.ts`, out of a call: the bell says it in the
  language of whoever reads it. Its sentences are in `messages/news.ts`.
- **Refusals.** The reasons are in `world/refuse.ts`, their sentences in `messages/refused.ts`. A new reason
  does not compile without both languages.
- **What is open is in the address**: `desk/address.ts` reads and writes it. `look`, `theme`, `density`, `show`, `story`,
  `still` and `bare` belong to the bar.
- **States.** `?show=loading|empty|error|slow|refuse` is answered by the server for every view.

## Shared parts

| Part | What |
|------|------|
| `words.ts`, `useWords()` | money, days, "yesterday, 15:42", "Due Friday", people ("You"), the value of a field. No view formats by itself |
| `marks.ts` | one icon, tone and word for each state and type |
| `parts/DocumentPages.vue` | the pages of one version in the block PageViewer: marks, pins, words; a photo, a PDF or a file as they are |
| `parts/PageText.vue` | the same pages as running text, where a table stays a table and columns that share a name stand under it: how one reads a log on a phone |
| `parts/ChangeList.vue` | what a version says differently, clause by clause, and what that comes to; each line leads to its place |
| `parts/facts.ts` | `useFacts(fields, names)`: what was read from a page, as it is said beside it |
| `parts/found.ts` | `marksOf({ fields, changes, checks }, t)`: what was found in a document, as marks on its pages |
| `parts/place.ts` | `providePlace(useMarkLink())` in the view that shows the pages, `usePlace()` in what stands beside them: `v-bind="of(block)"` ties an element to its place both ways, `show(block)` goes there; `useWayToPage(place, panel)` where a panel covers the page |
| `parts/PageThumb.vue` | the first page in small, for rows and previews |
| `parts/PageButton.vue`, `parts/DocumentCell.vue` | the first page beside the facts, a press reads it; a document in a row of a table: page, name, whom from; `large` where the page is half the answer, `pile` where there are several |
| `parts/PickFor.vue` | a list to choose from beside whatever asked for it: a folder for five documents, tags; `show(element, what holds now)` |
| `parts/HandOverDialog.vue` | a step of a route goes to somebody else |
| `parts/OtherDocument.vue` | another document in a panel; with `against` two side by side that are enlarged and moved together, with `walk` one after the other through a list and `actions` to decide about each |
| `parts/route.ts` | `routeProps(route)`: a route as the block ApprovalRoute draws it, for `v-bind` |
| `parts/panes.ts`, `useRoom(box)` | `wide`, `medium` or `narrow`, by the width of the box and never of the window |
| `parts/step.ts`, `useStep(phone, list, opened)` | the model of Panes: on a phone what is opened from a list is a step for Back, and a link to it opens it |
| `parts/files.ts`, `useFiles(folder, done)` | files dropped or chosen, on their way into a folder; `parts/UploadRows.vue` shows them |
| `parts/begun.ts`, `beginOrGoOn(name, make)` | what somebody has begun to fill in and not sent: the form of a document on the desk, a note on a page; it waits while they look elsewhere |
| `parts/AnswerButtons.vue` | Send back and Approve, the same two wherever a document is decided |
| `parts/TitleWords.vue` | a name whose numbers do not break into two lines |

## A new view

1. `messages/<view>.ts`, and its line in `messages/index.ts`.
2. `<view>/<View>View.vue` with one `Page` as its root and a `data-page`.
3. A route in `index.ts`, and the entry in `navigation` when it is an area. Until then nothing links to it: a test
   checks that every notification leads to a view that exists.
4. German says du, as the pieces do, and Sie only on the page for somebody outside; `messages/messages.test.ts` holds both.
5. `<view>/<view>.mounted.test.ts`: `openView('/<path>')` and what a person does there (`press`, `key`, `write`, `submit`) from `../acting`. Rules and calls alone are
   quicker with `openArchive()` from `testing.ts`.
6. Its row in `../documents.md`. The guided minute is `story.ts`: a view that changes what it points at breaks
   `story.mounted.test.ts`, on a desk or on a phone. The guide reads the words and addresses of all its steps when it starts, so
   they cannot follow from what somebody chose on the way.
