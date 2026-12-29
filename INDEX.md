# INDEX

Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in
brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for
`ui/format.ts` it is `ui/format.md`): read it before the code. `*` works over livewire (`just needs <Name>` asks its
pieces, too). No match here:
`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.

## Frame
- ui/Tabs: Row of tabs with icons and counts, as buttons or router links, with panel and address (counted tabs)
- ui/AppShell: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock (sidebar)
- ui/Breadcrumb: Where a page stands, from the top down, in one line at every width (breadcrumbs)
- ui/NavList: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels (nav list)
- ui/Page: The content column of a page: its width, margins and rhythm, or panes that fill the screen (container)
- ui/PageHeader: The head of a page: the way up, title and status, facts, actions that fold, views, and a bar that stays (heading)
- ui/Panes: A list, what is open and its details side by side, one at a time on a phone (split view)
- ui/blocks/CommandPalette*: One field behind Cmd or Ctrl and K that finds records, places and commands by name (quick search)

## Actions
- ui/Button: Button in five variants, also as a link, a toggle or an icon alone, with busy, done and its key (submit)
- ui/CopyButton: Button that copies one value and says whether it worked (clipboard)
- ui/Kbd: The keys of a shortcut as caps, with the words of this computer's keyboard (keyboard key)
- ui/Menu: List of actions behind one button, for table rows, cards and the top bar (dropdown)
- ui/SegmentedControl: Two to five short choices side by side, one of them on, with a marker that slides (button group)
- ui/SplitButton: Button for the usual way to do something, with the other ways to do it behind a chevron (split button)
- ui/ActionBar: Save and Cancel of a form, in reach at the bottom while there is something to save (save bar)

## Input
- ui/Calendar: One or two months to choose a day or a range from (date picker)
- ui/Checkbox: A box to tick, with its label and an optional line under it; one yes or no, or any number of a few (tick box)
- ui/Combobox: One value out of a long list, found by typing, also on the server or made on the spot (autocomplete)
- ui/DateField: A date typed the way people write it, or chosen in a calendar (date field)
- ui/Field: Label, hint, error, warning and count around one control (form field)
- ui/Input: One line of text, an email, a password or a search, as high as the Button beside it (text field)
- ui/MoneyInput: An amount of money in whole cents, typed the way people write it, small sums included (price)
- ui/NumberField: A quantity, hours or a percentage, typed or changed with minus and plus, safe from the wheel (number input)
- ui/RadioGroup: One choice out of a few, all in view, as a list, cards or pictures (radio group)
- ui/Select: One value out of a short list: the native field, a drawn list for a mouse, a phone's own picker (enum field)
- ui/Slider: A number between two ends set by dragging, or two of them for a range, with its value beside it (range slider)
- ui/Switch: On and off for a setting that applies at once, with the wait and the refusal of the server (toggle)
- ui/Textarea: Multi-line text field that grows with its content (comment box)
- ui/TimeField: A time of the day, typed the way people write it (time field)
- ui/TokenField: Several values in one field as tokens, from a list, the server, or made while typing (tags input)
- ui/ValuePicker: A value changed where it stands, in a cell or a row of facts: text at rest, a list on a press or a key (inline edit)
- ui/blocks/DetailForm: Edit form of one record, with a bar that names what changed, saves it, or takes a discard back (edit record)
- ui/blocks/LineItems: Lines of an invoice, order or quote, with totals (line items)
- ui/blocks/LiveForm*: State of an edit form over a live record that saves only touched fields (useLiveForm)
- ui/blocks/Markdown*: Formatted text: a safe viewer and an editor (rich text)
- ui/blocks/PeriodPicker: A month, a quarter or a year of the books, with the closed ones on a ground of their own (month picker)
- ui/blocks/RangePicker: From one day to another: a quick choice, typed or in a calendar (date range)
- ui/blocks/RecurrenceField: When something comes back, as a sentence with its next dates (recurring)
- ui/blocks/Stepper: A form in several steps: errors in their step, nothing lost going back, a review (wizard)

## Lists
- ui/FilterBar: The row over a list: search, filters and tools (toolbar)
- ui/ItemList: Rows of two lines to work through by key, one of them open beside the list (item list)
- ui/Pagination: What a list shows of how many, and the pages of it by number, or previous and next without a total (load more)
- ui/SwipeRow: A row pulled aside to finish it or keep it for later, also by Button (swipe left)
- ui/Table: Rows to compare: sort, group, sum, open, tick and edit in place, in two lines on a phone (data grid)
- ui/Tree: Folders in folders: opened, chosen, renamed in place, moved, with columns if need be (tree view)
- ui/blocks/Board*: Kanban board whose cards move by mouse, finger, keys or menu (trello board)
- ui/blocks/ColumnsPicker: Which columns of a table are shown, and their order (show columns)
- ui/blocks/FacetFilter*: Narrows a list by values with live counts, times and amounts (filter chips)
- ui/blocks/SearchTable*: Live list with search, order, ticked rows and pages (data table)

## Figures
- ui/BarList: The largest first: names, bars, amounts and each one's share of the whole (leaderboard)
- ui/CellGrid: Up to 500 things at once, one cell each with its state in shape and colour, one of them opened or found (heatmap)
- ui/Chart: Lines, areas, steps or bars over time, above and below zero, with a reading and a table (graph)
- ui/Distribution: How long things took, one bar per length, with the lines most stay under and what is still open (histogram)
- ui/Figure: One number with its name and comparison, which says by how much your own action changed it (key figure)
- ui/Meter: An amount against its limit as a bar, with what is too much and what a change would do (budget, burn)
- ui/ProgressBar: How far something that runs has come, as a thin line; it says so when nobody knows (progress bar)
- ui/ProgressRing: One share of a whole as a ring, with the amounts behind it (donut, gauge)
- ui/ShareBar: One whole divided into its parts to scale, every amount as text, each part a filter if you like (breakdown)
- ui/Sparkline: The course of one number as a small line or bars, to stand beside it (mini chart)
- ui/StatusTile: A key figure on a card, a word when something is wrong, a link to its list (kpi, metric)
- ui/blocks/Lanes: Bars on a time axis and their links (gantt chart)
- ui/blocks/LoadGrid: Who has how much to do when, against a limit (workload)

## Overlays
- ui/Dialog: Modal window for a decision or a short form (confirm)
- ui/HoverCard: Who or what a name in the text is, beside the name, by hover, focus and tap (hover card)
- ui/Popover: Panel anchored to its trigger, the base of menus and pickers (flyout)
- ui/Sheet: Panel from the side, on phones from the bottom (drawer)
- ui/ShortcutSheet: Every key that works on this page, behind the question mark (cheat sheet)
- ui/Tooltip: One plain sentence beside its trigger, on hover and focus (hover hint)

## Messages
- ui/EmptyState: What stands where content would stand, says why there is none and offers the one next step (empty state)
- ui/Skeleton: Placeholder in the shape of what is loading, and the way from it to the result (shimmer)
- ui/Toast: Short message after an action, with Undo where it helps (snackbar)
- ui/Banner: Notice that stands as long as its cause does, with what to do and one Button (alert)
- ui/blocks/ConnectionBanner*: Says what keeps the page from its server (network, server, session, version) and what still works (offline)
- ui/blocks/FeedbackCapture*: Report a problem in one sentence; errors, browser and a picture go along (bug report)
- ui/blocks/JobProgress*: Work in the background: how far, how long still, its result; a tray for the top bar (progress bar)
- ui/blocks/NotificationInbox*: A bell that counts what waits for you, and a panel with the news of the last days behind it (unread)
- ui/blocks/UpdateHint*: A quiet Button in the top bar when a newer version waits, and what a reload would lose (app update)
- ui/blocks/WhatsNew: After an update, once: what is new and the way there, in the corner of the page (what's new)

## Surfaces
- ui/Avatar: Who is meant, small: picture or initials of a person, a company or an agent, with presence (user picture)
- ui/AvatarGroup: Who belongs to one thing, as a few overlapping discs and "+3", with every name one press away (avatar stack)
- ui/Badge: A word or a number someone has to notice: a state, a count, a tag that can be taken away (chip, pill)
- ui/BrandPanel: The brand's ground beside a sign-in: the drawing of the look, a name, one sentence (hero panel)
- ui/Card: One topic on one surface: title, actions, body, footer; as a whole a link when it has one (panel, box)
- ui/DescriptionList: Names and their values, to read, to copy and to change in place (key value)
- ui/Disclosure: A row, or a small line in a text, that opens what belongs to it (accordion)
- ui/Icon: A Lucide icon by its name, in three sizes with one weight of line (symbol)

## Records
- ui/Steps: Steps that go one way, as segments of one bar with their names (stages)
- ui/blocks/Activity: Who did what when on a record, by day, with old and new values and comments (history)
- ui/blocks/ApprovalRoute: Who has to agree, in which order, whose turn it is and since when (sign-off)
- ui/blocks/Checklist: What has to be so before one can go on, or the plan of somebody at work (checks)
- ui/blocks/DecisionCard: A question one person answers: values, until when, what follows, the answer (approve)
- ui/blocks/DetailDrawer*: One record beside its list, or over it (quick view)
- ui/blocks/Diff: Compares two versions: text, code or fields (what changed)
- ui/blocks/RecordNav*: Previous and next record, in the order of the list (record pager)
- ui/blocks/WorkflowStatus*: Where a record stands on its way, and the transitions that may follow (order status)

## Conversation
- ui/ReactionBar: Marks and short words under a message, with who and how many (reactions)
- ui/blocks/CallBar: A call, a running time or an agent at work, in the frame while the view changes (call bar)
- ui/blocks/Composer: Field for a message: files, @ and / lists, a draft, Send and Stop in one place (chat input)
- ui/blocks/MessageList: A conversation by day and person, with new and older ones, that never jumps (chat)

## Files
- ui/FileTile: One file as a row or a tile: picture or type, name, size, and what happens to it on its way (attachment)
- ui/blocks/FileUpload*: Drop, paste, choose or photograph files; progress, Cancel and Retry for each (retry all)
- ui/blocks/Lightbox: A picture, a page or a file large over the page, and the way to the next (image viewer)
- ui/blocks/PageViewer: The pages of a document: size, thumbnails, words, notes, marks tied to fields (pdf viewer)

## Agents
- ui/agent: Names the actions of a page, finds a target on screen and acts on it (app map)
- ui/AgentCursor: A pointer that carries out a plan, step by step (drive mode)
- ui/Citation: A number behind a sentence that opens its source, also in an agent's text (citations)
- ui/Spotlight: Points at one thing on the page, with a sentence (coach mark)
- ui/blocks/AgentDock*: The app's agent: its answers with sources, its work, approvals, guided plans (chatbot)
- ui/blocks/Commentary: A developer uses the page and says what they think; voice, pointer and presses become tasks for the agent (think aloud)
- ui/blocks/Tour: Leads a person through a plan on the real page (product tour)

## Accounts
- ui/blocks/ApiKeyManager*: A person's API keys, a secret shown once, a new one in place of one that ends, and revoke (api tokens)
- ui/blocks/DevLogin: Sign in as a test user with one press, for development builds only (seed users)
- ui/blocks/ImpersonationBanner: The mode an administrator is in while acting as another user: who, how long, and the way out (impersonate)
- ui/blocks/LoginForm: Sign-in card: the company login first, then password, then the code of the second factor (sign in)
- ui/session.ts*: Who is signed in, with login, logout, impersonation and the live pair (current user)

## Modules
- ui/address.ts: What several pieces share in the query of the address (url state)
- ui/amount.ts: Numbers read the way people write them, "1.234,5", "1234.5" or "45+44,25", as exact whole units (parse number)
- ui/beyond.ts: Whether an element has left the screen at the top or is still below it (stuck)
- ui/changed.ts: Shows people for a moment which values their own action changed, and stays quiet for everybody else's (difference)
- ui/dates.ts: Days as text, so that no date slips by one in another time zone (plain date)
- ui/drag.ts: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into its place (reorder)
- ui/due.ts: Until when something has to be done, in words, and whether it is late (due date)
- ui/failure.ts*: Why the rows on the screen are not up to date: it stays while "Try again" is on its way, until new rows came (failed read)
- ui/fileDrop.ts: Files dropped from the computer or pasted reach the place that takes them, and never open in the tab (drop files)
- ui/fit.ts: How many things of a row have room, measured, so the rest can stand behind a More (overflow)
- ui/focus.ts: Gives the keyboard focus a sensible place when the element that had it is gone (focus return)
- ui/format.ts: Dates, relative times, numbers, money and file sizes in the app's language (currency)
- ui/listbox.ts: What an option is, and what every list to choose from needs: keys, typed text, marked words, groups (listbox keys)
- ui/media.ts: Whether a media query matches, as a ref, for what CSS alone cannot decide (breakpoint)
- ui/modal.ts: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled (focus trap)
- ui/now.ts: The app's clock, so that relative and running times stay true, change together and rest when nobody looks (current time)
- ui/OptionList: The open list behind Combobox, TokenField and ValuePicker, to build another picker on (option list)
- ui/outdated.ts: Loads the new version when a tab that was open during a release asks for a page whose file is gone (deployment)
- ui/place.ts: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor (positioning)
- ui/releases.ts: Parser for changelog files and the rule when to show the news
- ui/rows.ts: Rows that come, go and travel while the reader keeps the place (flip)
- ui/scroll.ts: A box goes to a place in it in the time of the look, and stops under a hand (scroll to)
- ui/selection.ts: Which rows are ticked: one, a range with Shift, all of them (shift click)
- ui/shortcuts.ts: Every key of the app in one registry: silent in fields and under dialogs, listed behind the question mark (hotkey)
- ui/stage.ts: Says whether this is a development system or production, and who sees a tool that is meant for developers (environment)
- ui/steady.ts: A second press never runs what took the first one's place (double click)
- ui/submit.ts: One call behind a form or a button, sent once, with every failure as a sentence where it belongs (submit form)
- ui/swipe.ts: Something a finger pushes away, a sheet down, a toast to the side, or lets go so that it comes back (pull down)
- ui/tempo.ts: The look's time and curve for what a script moves, and nothing where motion is reduced (animate)
- ui/theme.ts: Light, dark or the system's theme, density and motion, chosen by a person and remembered (dark mode)
- ui/tokens.css: What each design token is for, what a look must set, and the shared movements (colour, font)
- ui/undo.ts: A history of what people did, taken back from a toast or with Ctrl or Cmd and Z, a bulk change in one step (redo, ctrl z)
- ui/way.ts: The list a record was opened from, as it was left (list context)
- ui/zoom.ts: How large a picture or a page stands in a box: fit, steps, pinch, wheel, pull (zoom in, pan)

## Pages
- pages/Changelog: Release notes: every version, what changed in it and for whom (all changes)
- pages/Dashboard*: Start page as the sheet of the day: what was ordered, what waits for somebody, the newest orders, jobs (home page)
- pages/DetailPage*: One record: what counts first, what belongs to it, one next step (record page)
- pages/Directory*: People and places by face, picture and letter, with a search and tabs (card grid)
- pages/Feedback*: What users sent with Send feedback: read, planned, done or declined, one after the other (feedback log)
- pages/FigureDashboard*: Start page around one leading figure, without boxes (revenue page)
- pages/ListPage*: All records of one kind: views, search, filters, a preview beside the list (table page)
- pages/LoginPage: Sign-in, forgot, change password and signed out, alone or beside the brand (logout)
- pages/MosaicDashboard*: Start page of unlike tiles, each one sentence and what it speaks of, with the work of the day in the large one (bento grid)
- pages/SettingsPage*: Settings in parts, each saved for itself (preferences)
- pages/WatchDashboard*: Start page of what has stopped, is late or waits, and the last day (watch list)

## Patterns
- patterns/adding-to-an-app-that-exists.md: One piece on one page of an app with its own styles, without setting a whole project up (existing app)
- patterns/adding-the-in-app-agent.md: Giving an application its own agent, on the page and on the server (assistant)
- patterns/building-a-form.md: Edit and create forms, their errors, and which control for which choice (validation)
- patterns/building-a-list-page.md: Search, filter and sort records, look into one beside the list, change several at once (list page)
- patterns/building-a-settings-page.md: What belongs to the person and what to the company, and which setting saves at once (preferences)
- patterns/choosing-a-look.md: Which look for which product, and the pages and fonts that go with it (theme, brand)
- patterns/feedback-from-users.md: Every project takes feedback and has a page to work through it; the server side, start to end
- patterns/file-uploads-and-jobs.md: Uploads, background jobs and how both report back (import)
- patterns/login-and-session.md: Sign-in, sign-out, the route guard and impersonation, start to end (oidc, sso)
- patterns/showing-a-change.md: What moves when something changes, for how long, and what never moves (animation)
- patterns/showing-figures.md: Which figure answers which question, and where its numbers come from (kpi, trend)
- patterns/showing-live-data.md: Loading, failed, empty and stale data, lists and running clocks (websocket)
- patterns/updating-older-copies.md: Copies made by hand, before there was a copy command, brought to today's version, with every name that is gone (upgrade)
- patterns/working-without-a-backend.md: Clickable data in the browser until there is a livewire server; when it comes, no page changes (mock data)

## Not here, use this
- color picker, colour picker: the native `<input type="color">`
- rating, stars: `RadioGroup`
- wysiwyg editor: `Markdown`, with toolbar and preview
- infinite scroll, virtual list, virtual scroll: `Pagination`: with pages while the total is known, with `mode="cursor"` where nobody counts it
- carousel, slideshow: `Card`s in a grid with `Pagination`, nothing hidden
- calendar view: a `Table` with start and end
- divider, separator: space first, else a border in `--ui-border`
- stack, flex, layout grid: CSS with `gap: var(--ui-space-4)`; the column of a page is `Page`, a list beside its open record `Panes`
- map, video player, code editor, spreadsheet: a library of its own, dressed in the `--ui-*` tokens
- hero, pricing table, testimonials: none, the collection has no marketing pages
