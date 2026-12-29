# Aktenried: what to look up here

The archive of a company, sample `documents`, opened at `/app/documents/desk`. For an agent that builds something like it
with the collection: which view shows which pattern, which pieces it is made of, where to read it. Paths are below
`demo/src/samples/documents/`; a piece is `ui/<Name>/` or `ui/blocks/<Name>/`, its card says how it is used. How the
application is put together and its rules: `documents/README.md`. States of every view: `?show=loading`, `empty`, `error`,
`slow`, `refuse`.

## Views

| Address | The pattern | Pieces | Read |
|---------|-------------|--------|------|
| `/desk` | Decisions, one after the other: the pile, the page itself, the answer with its reasons; the next one opens at once. On a phone the list, then the page with a bar that opens the rest | `Panes`, `ItemList`, `PageViewer`, `Checklist`, `ActionBar`, `Sheet` | `desk/DeskView.vue`, `desk/useDesk.ts`, `desk/DecisionPane.vue` |
| `/desk?doc=DOC-1192` | A form filled in by the machine: what it could not read well comes first, with its line of the page enlarged; the rest only has to be agreed with | `Field`, `Combobox`, `DateField`, `MoneyInput`, `TokenField` | `desk/FileForm.vue`, `desk/AskedField.vue`, `desk/PageClip.vue` |
| `/library/leases` | Folders, which of the monthly papers one is missing, their list, one record in small; carried by hand, by key or by menu, many at once; as rows or as pages | `Tree`, `SearchTable`, `FacetFilter`, `FileUpload` | `library/LibraryView.vue`, `library/useCarry.ts`, `library/columns.ts` |
| `/search?q=pump` | Search in the words of every page: the passages, and the page beside them; which version counts is said before somebody relies on one that is not agreed; a search is an address and can be kept | `FilterBar`, `ItemList` | `search/SearchView.vue`, `search/useSearch.ts`, `document/InForce.vue` |
| `/documents/DOC-0412` | A record page around a paper: marks, notes on the page, versions and which of them counts, who agrees, what happened | `PageHeader`, `Panes`, `PageViewer`, `Tabs`, `Activity` | `document/DocumentView.vue`, `document/useActions.ts` |
| `/documents/DOC-0412/compare` | Two versions, clause by clause, each change with what it comes to, and the answer in the same place | `Diff`, `ValuePicker` | `compare/CompareView.vue`, `compare/useComparison.ts` |
| `/approvals` | Who has what and since when: a table in groups, one record beside it; the button of a row is what its reader can do about it, remind, put right or decide | `SearchTable`, `DetailDrawer`, `ApprovalRoute` | `approvals/ApprovalsView.vue`, `approvals/useRouteActs.ts` |
| `/retention` | Something without a way back: first what stays and why, then a question that shows what goes and wants the number typed, one run at a time that can be stopped, and the proof, written line by line while it runs | `Table`, `Dialog`, `ProgressBar` | `retention/DestroyDialog.vue`, `retention/Destruction.vue` |
| `/sharing` | Links for people outside, with an end and a password, and the page they see, which says so when a newer version arrives while it lies open | `SearchTable`, `DetailDrawer`, `Dialog`, `CopyButton` | `sharing/ShareDialog.vue`, `sharing/GuestPage.vue` |

`patterns/building-a-list-page.md`, `building-a-form.md`, `showing-live-data.md` and `file-uploads-and-jobs.md` of the
collection say the same in general; here they are at work.

## One thing, one place

| You need | Look at |
|----------|---------|
| What stands beside a page points at a place on it, and the other way round | `parts/place.ts`, `parts/PlaceRow.vue`, `parts/found.ts` |
| Undo for every command, words of the toast that lead there, a refusal as a sentence | `useCommand.ts`, `messages/refused.ts` |
| Counts that agree everywhere, because the read computes them | `world/reads.ts` |
| What is open is in the address, and Back closes it on a phone | `desk/address.ts`, `parts/step.ts` |
| Three panes, two, one: by the room, not by the device | `parts/panes.ts`, `desk/panes.ts` |
| One icon, tone and word for a state; money, days and people said in one way | `marks.ts`, `words.ts` |
| Rules as functions with tests of their own: who decides, how long a thing is kept, what a change comes to | `rules/` |
| Search over everything with Ctrl K, the found page beside it | `shell/search.ts`, `shell/FoundPage.vue` |
| Files dropped or chosen anywhere, on their way as rows | `parts/files.ts`, `parts/UploadRows.vue` |
| A notice for somebody else, in their language | `world/news.ts` |
| Which area is marked while a record is open | `shell/frame.ts`, `match` in `shell/DocumentsShell.vue` |
| A guided minute with a way of its own on a phone, run by a test | `story.ts`, `story.mounted.test.ts` |

## What to copy and what not

- Take the pieces from `ui/`, the way of putting them together from here. `useCommand.ts`, `words.ts` and `marks.ts` fit any
  application; `parts/` belongs to one that shows documents.
- `world/` stands in for a server. In a project the reads and calls are the ones livewire generates, and the views stay.
- `papers/` and `sheets/` draw what others would have as PDF files: PageViewer takes both.
- The documents stay in the language they were written in; only the words of the interface are translated.
- No view has a colour, a size or a shadow of its own: all eight looks and both themes come from the tokens.
