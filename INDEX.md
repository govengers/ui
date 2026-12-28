# INDEX

Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in
brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for
`ui/format.ts` it is `ui/format.md`): read it before the code. `*` reads live data over livewire. No match here:
`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.

## Frame
- ui/Tabs: Row of tabs with icons and counts, as buttons or as router links, with its panel and its place in the address (sub navigation)
- ui/AppShell: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock (sidebar, navbar)
- ui/Breadcrumb: Where a page stands, from the top down, in one line at every width (breadcrumbs, path)
- ui/NavList: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels (side navigation)
- ui/Page: The content column of a page: its width, margins and rhythm, or panes that fill the screen (container, page root)
- ui/PageHeader: The head of a page: the way up, title and status, facts, actions that fold, views, and a bar that stays (heading, back link)
- ui/blocks/CommandPalette*: One field behind Cmd or Ctrl and K that finds records, places and commands by name (quick search, ctrl k)

## Actions
- ui/Button: Button in five variants, also as a link, a toggle or an icon alone, with busy, done and why it is off (submit, icon button)
- ui/CopyButton: Button that copies one value and says whether it worked (clipboard, copy link)
- ui/Kbd: The keys of a shortcut as caps, with the words of this computer's keyboard (keyboard key, ctrl)
- ui/Menu: List of actions behind one button, for table rows, cards and the top bar (dropdown, kebab menu)
- ui/SegmentedControl: Two to five short choices side by side, one of them on, with a marker that slides (segmented control)
- ui/SplitButton: Button for the usual way to do something, with the other ways to do it behind a chevron (split button)
- ui/ActionBar: Save and Cancel of a form, in reach at the bottom while there is something to save (save bar)

## Input
- ui/Calendar: One or two months to choose a day or a range from (date picker)
- ui/Checkbox: A box to tick, with its label and an optional line under it; one yes or no, or any number of a few (tick box, opt in)
- ui/Combobox: One value out of a long list, found by typing, also on the server or made on the spot (autocomplete)
- ui/DateField: A date typed the way people write it, or chosen in a calendar (date field, due date)
- ui/Field: Label, hint, error and count around one form control, and the place where every form says what is wrong (form field, required)
- ui/Input: One line of text, an email, a password, a date or a search, as high as the Button beside it (text field)
- ui/MoneyInput: An amount of money in whole cents, typed the way people write it, small sums included (price, currency)
- ui/NumberField: A quantity, hours or a percentage, typed or changed with minus and plus, by whole packs, safe from the wheel (number input, unit)
- ui/RadioGroup: One choice out of up to about five, all in view, as a list or as cards with a price or a picture (radio buttons)
- ui/Select: One value out of a short list: the native field, a drawn list for a mouse, a phone's own picker (enum field, dropdown)
- ui/Slider: A number between two ends set by dragging, or two of them for a range, with its value beside it (range slider, volume)
- ui/Switch: On and off for a setting that applies at once, with the wait and the refusal of the server (toggle, feature flag)
- ui/Textarea: Multi-line text field that grows with its content (comment box, notes)
- ui/TimeField: A time of the day, typed the way people write it (time field)
- ui/TokenField: Several values in one field as tokens, from a list, the server, or made while typing (tags input, chips)
- ui/ValuePicker: A value changed where it stands, in a cell or a row of facts: text at rest, a list on a press or a key (inline edit)
- ui/blocks/DetailForm: Edit form of one record, with a bar that names what changed, saves it, or takes a discard back (edit record)
- ui/blocks/LiveForm*: State of an edit form over a live record that saves only touched fields (useLiveForm)
- ui/blocks/Markdown*: Formatted text: a viewer that is safe with anybody's text, and an editor (rich text, mention)
- ui/blocks/PeriodPicker: A month, a quarter or a year of the books, with a lock on closed ones (accounting period)
- ui/blocks/RangePicker: From one day to another: a quick choice, typed or in a calendar (date range, period)
- ui/blocks/RecurrenceField: When something comes back, as a sentence with its next dates (recurring, repeat)
- ui/blocks/Stepper: A form in several steps: errors in their step, nothing lost going back, a review (wizard)

## Lists
- ui/Pagination: What a list shows of how many, and the pages of it by number, or previous and next without a total (rows per page, pager)
- ui/SwipeRow: A row pulled aside to finish it or keep it for later, also by Button (swipe to archive)
- ui/Table: Rows to compare: sort, group, sum, open, tick and edit in place, in two lines on a phone (data grid, list)
- ui/blocks/Board*: Kanban board whose cards move by mouse, finger, keys or menu (trello board)
- ui/blocks/ColumnsPicker: Choice of the visible table columns, remembered in the browser (column chooser)
- ui/blocks/FacetFilter*: List filter with a live count per value and one chip per property (filter chips)
- ui/blocks/SearchTable*: Live list with search, sorting, selection, row menu and pager (data table)

## Figures
- ui/BarList: The largest first: names, bars, amounts and each one's share of the whole (leaderboard, top ten)
- ui/CellGrid: Up to 500 things at once, one cell each with its state in shape and colour, one of them opened or found (heatmap, status grid)
- ui/Chart: Lines, areas, steps or bars over time, above and below zero, with a reading and a table (graph, time series)
- ui/Distribution: How long things took, one bar per length, with the lines most stay under and what is still open (histogram, median)
- ui/Figure: One number with its name and comparison, which says by how much your own action changed it (key figure, kpi)
- ui/Meter: An amount against its limit as a bar, with what is too much and what a change would do (budget, quota, usage)
- ui/ProgressRing: One share of a whole as a ring, with the amounts behind it (donut, gauge, quota)
- ui/ShareBar: One whole divided into its parts to scale, every amount as text, each part a filter if you like (breakdown, pie chart)
- ui/Sparkline: The course of one number as a small line or bars, to stand beside it (mini chart)
- ui/StatusTile: A key figure on a card, a word when something is wrong, a link to its list (kpi, stat card)
- ui/blocks/Lanes: Bars on a time axis and their links (gantt chart, trace)
- ui/blocks/LoadGrid: Who has how much to do when, against a limit (workload, shift load)

## Overlays
- ui/Dialog: Modal window for a decision or a short form (confirm, popup)
- ui/HoverCard: Who or what a name in the text is, beside the name, by hover, focus and tap (hover card)
- ui/Popover: Panel anchored to its trigger, the base of menus and pickers (dropdown panel)
- ui/Sheet: Panel from the side, on phones from the bottom (drawer, side panel)
- ui/ShortcutSheet: Every key that works on this page, behind the question mark, with the switch for keys that act on their own (shortcut list, help)
- ui/Tooltip: One plain sentence beside its trigger, on hover and focus (hover hint)

## Messages
- ui/EmptyState: What stands where content would stand, says why there is none and offers the one next step (empty state, 404)
- ui/Skeleton: Placeholder in the shape of what is loading, and the way from it to the result (loading state)
- ui/Toast: Short message after an action, with Undo where it helps (snackbar)
- ui/Banner: Notice that stands as long as its cause does, with what to do and one Button (alert, callout)
- ui/blocks/ConnectionBanner*: Says what keeps the page from its server (network, server, session, version) and what still works (offline)
- ui/blocks/FeedbackCapture*: Report dialog that adds errors and environment, and shows what it sends (bug report)
- ui/blocks/JobProgress*: Background job with its progress, result, Cancel and Retry (progress bar)
- ui/blocks/NotificationInbox*: A bell that counts what waits for you, and a panel with the news of the last days behind it (unread, mark as read)
- ui/blocks/UpdateHint*: Notice that a newer version is deployed, with Reload (new version)
- ui/blocks/WhatsNew: Release notes in a dialog, once per user and version (changelog dialog)

## Surfaces
- ui/Avatar: Who is meant, small: picture or initials of a person, a company or an agent, with presence (profile picture)
- ui/AvatarGroup: Who belongs to one thing, as a few overlapping discs and "+3", with every name one press away (avatar stack, crew)
- ui/Badge: A word or a number someone has to notice: a state, a count, a tag that can be taken away (chip, pill)
- ui/BrandPanel: The brand's ground beside a sign-in: the drawing of the look, a name, one sentence (hero panel)
- ui/Card: One topic on one surface: title, actions, body, footer; as a whole a link when it has one (panel, box, tile)
- ui/DescriptionList: Names and their values, to read, to copy and to change in place (key value, facts)
- ui/Disclosure: A row, or a small line in a text, that opens what belongs to it (accordion, details)
- ui/Icon: A Lucide icon by its name, in three sizes with one weight of line (symbol, glyph)

## Records
- ui/Steps: Steps that go one way, as segments of one bar with their names (stages, track)
- ui/blocks/Activity: Who did what when on a record, by day, with old and new values and comments (activity feed)
- ui/blocks/ApprovalRoute: Who has to agree, in which order, whose turn it is and since when (approval chain)
- ui/blocks/Checklist: What has to be so before one can go on, or the plan of somebody at work (checks, readiness)
- ui/blocks/DecisionCard: A question one person answers: values, until when, what follows, the answer (approve, decline)
- ui/blocks/DetailDrawer*: Side panel with one record, with previous and next through the list (quick view)
- ui/blocks/WorkflowStatus*: Where a record stands on its way, and the transitions that may follow (state machine)

## Conversation
- ui/ReactionBar: Marks and short words under a message, with who and how many (emoji reactions)
- ui/blocks/CallBar: A call, a running time or an agent at work, in the frame while the view changes (call bar, mute)
- ui/blocks/Composer: Field for a message: files, @ and / lists, a draft, Send and Stop in one place (message composer)
- ui/blocks/MessageList: A conversation by day and person, with new and older ones, that never jumps (chat, message list)

## Files
- ui/blocks/FileUpload*: Dropzone with progress, retry and the list of uploaded files (drag and drop upload)

## Agents
- ui/agent: Names the actions of a page, finds a target on screen and acts on it (action registry)
- ui/AgentCursor: Visible pointer that carries out a plan on the page, step by step (drive mode)
- ui/Citation: A number behind a sentence that opens its source, also in an agent's text (citations, sources)
- ui/Spotlight: Points at one thing on the page and says a sentence about it (coach mark)
- ui/blocks/AgentDock*: Chat with the app's agent, its steps and approvals, and guided plans (chatbot, assistant)
- ui/blocks/Tour: Leads a person through a plan, one step at a time, on the real page (product tour)

## Accounts
- ui/blocks/ApiKeyManager*: The user's API keys, with scopes, a secret shown once, and revoke (api tokens)
- ui/blocks/DevLogin: One-click sign-in as a test user, for development builds only (seed users)
- ui/blocks/ImpersonationBanner: The mode an administrator is in while acting as another user: who, how long, and the way out (impersonate, view as)
- ui/blocks/LoginForm: Sign-in card with password, OIDC or GitHub, and a second factor (sign in, two-factor)
- ui/session.ts*: Who is signed in, with login, logout, impersonation and the live pair (current user)

## Modules
- ui/amount.ts: Numbers read the way people write them, "1.234,5", "1234.5" or "45+44,25", as exact whole units (parse number, cents)
- ui/beyond.ts: Whether an element has left the screen at the top or is still below it (scroll position)
- ui/changed.ts: Shows people for a moment which values their own action changed, and stays quiet for everybody else's (highlight change)
- ui/changelog.ts: Parser for changelog files and the rule when to show the news (release notes)
- ui/dates.ts: Days as text, so that no date slips by one in another time zone (date without time)
- ui/drag.ts: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into a place the piece defines (drag and drop)
- ui/due.ts: Until when something has to be done, in words, and whether it is late (due date, deadline)
- ui/fit.ts: How many things of a row have room, measured, so the rest can stand behind a More (overflow, what fits)
- ui/focus.ts: Gives the keyboard focus a sensible place when the element that had it is gone (focus after delete)
- ui/format.ts: Dates, relative times, numbers, money and file sizes in the app's language (currency, percent)
- ui/listbox.ts: What an option is, and what every list to choose from needs: keys, typed text, marked words, groups (active option)
- ui/modal.ts: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled (modal behaviour)
- ui/now.ts: The app's clock, so that relative and running times stay true, change together and rest when nobody looks (current time, timer)
- ui/OptionList: The open list behind Combobox, TokenField and ValuePicker, to build another picker on (custom picker)
- ui/place.ts: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor (anchored panel, flip)
- ui/shortcuts.ts: Every key of the app in one registry: silent in fields and under dialogs, listed behind the question mark (keyboard shortcut)
- ui/steady.ts: A second press never runs what took the first one's place (double click)
- ui/submit.ts: One call behind a form or a button, sent once, with every failure as a sentence where it belongs (submit form, retry)
- ui/swipe.ts: Something a finger pushes away, a sheet down, a toast to the side, or lets go so that it comes back (swipe to dismiss)
- ui/theme.ts: Light, dark or the system's theme, remembered per user (dark mode)
- ui/tokens.css: What each design token is for, what a look must set, and the shared movements and letters (colour, theme, font)
- ui/undo.ts: A history of what people did, taken back from a toast or with Ctrl or Cmd and Z, a bulk change in one step (redo, take back)

## Pages
- pages/Changelog: Release notes page with every version and what changed in it (version history)
- pages/Dashboard*: Start page with key figures, orders per day, newest orders and jobs (home page, overview)
- pages/DetailPage*: One record with its fields, state, related list and Delete (record page)
- pages/Directory*: Records as cards, with tabs, search and pages (card grid, gallery)
- pages/FigureDashboard*: Start page around one leading figure, without cards (headline figure)
- pages/ListPage*: All records of one kind, with tabs, filters, bulk actions and a drawer (customers list)
- pages/LoginPage: Sign-in, signed-out and change-password screens (logout, login page)
- pages/MosaicDashboard*: Start page of unlike tiles on one grid, with one that leads (bento grid, overview)
- pages/SettingsPage*: Settings in tabs, each card with its own Save, and a danger zone (preferences)

## Patterns
- patterns/adding-to-an-app-that-exists.md: One piece on one page of an app with its own styles, without setting a whole project up (existing app, alias)
- patterns/adding-the-in-app-agent.md: Giving an application its own agent, on the page and on the server (assistant, chatbot)
- patterns/building-a-form.md: Edit and create forms, their errors, and which control for which choice (validation)
- patterns/building-a-list-page.md: A list page from top to bottom, with its data flow, states and deleting (search and filter)
- patterns/building-a-settings-page.md: Settings as one small form per topic, each with its own Save (preferences)
- patterns/choosing-a-look.md: Which look for which product, and the pages and fonts that go with it (theme, brand, preset)
- patterns/file-uploads-and-jobs.md: Uploads, background jobs and how both report back (import, export)
- patterns/login-and-session.md: Sign-in, sign-out, the route guard and impersonation, start to end (oidc, sso, api keys)
- patterns/showing-a-change.md: What moves when something changes, for how long, and what never moves (animation, motion)
- patterns/showing-figures.md: Which figure answers which question, and where its numbers come from (kpi, which chart)
- patterns/showing-live-data.md: Loading, failed, empty and stale data, lists and running clocks (websocket, real-time)
- patterns/working-without-a-backend.md: Clickable data in the browser until there is a server, then one file changes and no page (mock data, prototype)

## Not here, use this
- color picker, colour picker: the native `<input type="color">`
- rating, stars: `RadioGroup`
- wysiwyg editor: `Markdown`, with toolbar and preview
- tree, tree view, folder tree: one `ListPage` per level, the parent as its filter
- infinite scroll, virtual list: `Pagination`, with `cursor` for long lists
- carousel, slideshow: `Card`s in a grid with `Pagination`, nothing hidden
- calendar view: a `Table` with start and end
- split view, resizable panels: a list with its `DetailDrawer`
- divider, separator: space first, else a border in `--ui-border`
- stack, flex, layout grid: CSS with `gap: var(--ui-space-4)`; there are no layout components
- map, video player, code editor, spreadsheet: a library of its own, dressed in the `--ui-*` tokens
- hero, pricing table, testimonials: none, the collection has no marketing pages
