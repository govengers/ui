# Loftbell: what to look up here

A team chat, sample `chat`, opened at `/app/chat/catch-up`. For an agent that builds something like it with
the collection: which view shows which pattern, which pieces it is made of, where to read it. Paths are below
`demo/src/samples/chat/`; a piece is `ui/<Name>/` or `ui/blocks/<Name>/`, its card says how it is used. How
the application is put together and its rules: `chat/README.md`. States of every view: `?show=loading`,
`empty`, `error`, `offline`, `slow`, `refuse`.

## Views

| Address | The pattern | Pieces | Read |
|---------|-------------|--------|------|
| `/catch-up` | An inbox that is worked off: what waits with its reason in words, list and record side by side, Done and Later with the next one open at once; on a phone a list one pulls | `Panes`, `ItemList`, `Tabs`, `Menu` | `views/CatchUp.vue`, `views/catchup/triage.ts` |
| `/c/harbour-museum` | A conversation beside what is known about it: facts edited where they stand, what was decided, files, people | `Panes`, `MessageList`, `Composer`, `DescriptionList` | `views/Conversation.vue`, `views/about/About.vue` |
| `/c/harbour-museum/t/m7` | A thread as a second pane with an address of its own, what it asks and then its outcome shown in the channel, a question with one answer about money | `DecisionCard`, `ReactionBar` | `parts/Talk.vue`, `parts/Question.vue` |
| `/d/seun` | One person: what they wait for elsewhere, their hours, a message sent when they begin, a talk that goes on over every view | `CallBar`, `HoverCard`, `Textarea` | `views/about/AboutDirect.vue`, `parts/HuddlePane.vue`, `talking.ts` |
| `/files` | A table with a picture of the marked row, versions of one paper and which is valid, tiles for images, upload and drop | `Table`, `FacetFilter`, `FileTile`, `Lightbox`, `PageViewer`, `FileUpload` | `views/Files.vue`, `parts/fileWork.ts` |
| `/channels` | A list page with search and one action per row, in two groups: what one can join and where one is in; what is not found can be made with that name | `Table`, `Tabs`, `Menu`, `Dialog` | `views/Channels.vue`, `views/channels/NewChannel.vue` |
| `/search?q=glass` | Search with typed filters (`from:petra`), results by kind, what was said around one beside it, and which filter to drop when nothing is found | `FilterBar`, `FacetFilter`, `ItemList` | `views/Search.vue`, `views/search/looking.ts` |
| `/settings/notifications` | Settings that are saved as they are set, read out as one sentence, with what they would have done beside them | `RadioGroup`, `TokenField`, `TimeField`, `Sheet` | `views/Notifications.vue`, `views/notifications/rules.ts` |

`patterns/building-a-list-page.md`, `building-a-form.md`, `building-a-settings-page.md`, `showing-live-data.md` and
`showing-a-change.md` of the collection say the same in general; here they are at work.

## One thing, one place

| You need | Look at |
|----------|---------|
| The frame: areas, a list of one's own in the column, four tabs on a phone, a bar that stays over every view | `ChatShell.vue`, `ConversationList.vue` (`AppShell`, `NavList`) |
| Search over everything with Ctrl K, and its groups from plain functions | `find.ts` (`CommandPalette`) |
| Undo for every command: a command returns its way back, the toast and Ctrl Z take it | `act.ts`, `commands/` |
| Ask before instead: leaving what one cannot come back to | `parts/roomActs.ts` (`useConfirm`) |
| A press that waits for the server and can be refused in words | `commands/decide.ts`, `server.ts`, `parts/Question.vue` |
| Counts that agree everywhere because no view counts | `derive/`, `store.ts` |
| One name, one sign and one address for a record | `words.ts`, `parts/PlaceSign.vue`, `places.ts` |
| Everything open is in the address, and Back closes it | `views/Conversation.vue`, `reading.ts` |
| Three panes, two, one: by the room, not by the device | `room.ts`, `Panes` with `covers="opened"` |
| Letters as shortcuts only where one is not typing, and their list | `parts/letters.ts`, `useShortcuts` |
| New things while somebody reads: held back behind "1 new", a notice, a pause | `notices.ts`, `pause.ts`, `views/catchup/CatchUpList.vue` |
| Text with mentions, links and tables; suggestions for `@` and `#` | `parts/MessageText.vue`, `parts/signs.ts` |
| Dates, times and money in both languages | `words.ts`, `messages.ts`, `messages/` |
| Colleagues who answer, without a server | `script.ts`, `day.ts`, `begin.ts` |
| A guided story that a test runs, too | `story.ts`, `messages/story.ts` (`Tour`) |

## What to copy and what not

- Take the pieces from `ui/`, the way of putting them together from here. `parts/` belongs to a chat; `act.ts`,
  `find.ts` and the split into `commands/` and `derive/` fit any application.
- `state.ts`, `server.ts` and `script.ts` stand in for a server. In a project the commands call it and the views stay.
- The conversations stay in the language they were written in; only the words of the interface are translated.
- No view has a colour, a size or a shadow of its own: all eight looks and both themes come from the tokens.
