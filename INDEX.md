# INDEX

Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in
brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for
`ui/format.ts` it is `ui/format.md`): read it before the code. `*` reads live data over livewire. No match here:
`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.

## Frame
- ui/Tabs: Row of tabs with optional counts, as buttons or as router links (counted tabs)
- ui/AppShell: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock (sidebar)
- ui/Breadcrumb: Where a page stands, from the top down, in one line at every width (breadcrumbs)
- ui/NavList: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels (nav list)
- ui/Page: The content column of a page: its width, margins and rhythm, or panes that fill the screen (container)
- ui/PageHeader: The head of a page: the way up, title and status, facts, actions that fold, views, and a bar that stays (heading)
- ui/blocks/CommandPalette*: One field behind Cmd or Ctrl and K that finds records, places and commands by name (quick search)

## Actions
- ui/Button: Button in five variants, also as a link, a toggle or an icon alone, with busy, done and why it is off (submit)
- ui/CopyButton: Button that copies one value and says whether it worked (clipboard)
- ui/Kbd: The keys of a shortcut as caps, with the words of this computer's keyboard (keyboard key)
- ui/Menu: List of actions behind one button, for table rows, cards and the top bar (dropdown)
- ui/SegmentedControl: Two to five short choices side by side, one of them on, with a marker that slides (button group)
- ui/SplitButton: Button for the usual way to do something, with the other ways to do it behind a chevron (split button)
- ui/ActionBar: Save and Cancel of a form, in reach at the bottom while there is something to save (save bar)

## Input
- ui/Calendar: One or two months to choose a day or a range from, with marks, closed days and week numbers (date picker)
- ui/Checkbox: A box to tick, with its label and an optional line under it; one yes or no, or any number of a few (tick box)
- ui/Combobox: One value out of a long list, found by typing, also on the server or made on the spot (autocomplete)
- ui/DateField: A date typed the way people write it, or chosen in a calendar (date field)
- ui/Field: Label, hint, error and count around one form control, and the place where every form says what is wrong (form field)
- ui/Input: One line of text, an email, a password, a date or a search, as high as the Button beside it (text field)
- ui/MoneyInput: An amount of money in whole cents, typed the way people write it, small sums included (price)
- ui/NumberField: A quantity, hours or a percentage, typed or changed with minus and plus, by whole packs, safe from the wheel (number input)
- ui/RadioGroup: One choice out of up to about five, all in view, as a list or as cards with a price or a picture (radio group)
- ui/Select: One value out of a short list: the native field, a drawn list for a mouse, a phone's own picker (enum field)
- ui/Slider: A number between two ends set by dragging, or two of them for a range, with its value beside it (range slider)
- ui/Switch: On and off for a setting that applies at once, with the wait and the refusal of the server (toggle)
- ui/Textarea: Multi-line text field that grows with its content (comment box)
- ui/TimeField: A time of the day typed the way people write it, in the notation of the page (time field)
- ui/ValuePicker: A value changed where it stands, in a cell or a row of facts: text at rest, a list on a press or a key (inline edit)
- ui/blocks/DetailForm: Edit form of one record as a card, with loading, errors, Cancel and Save (edit record)
- ui/blocks/LiveForm*: State of an edit form over a live record that saves only touched fields (useLiveForm)
- ui/blocks/Markdown*: Markdown editor with toolbar, images and mentions, and a safe viewer (rich text)
- ui/blocks/PeriodPicker: A month, a quarter or a year of the books, with an arrow on each side and a lock on what is closed (month picker)
- ui/blocks/RangePicker: From when until when, for a list or a report, as a quick choice, typed or in a calendar (date range)
- ui/blocks/Stepper: Form in several steps with a step list, Back, Continue and Finish (wizard)

## Lists
- ui/Pagination: Pager with range and page size, or previous and next without a total (load more)
- ui/Table: Rows to compare: sort, group, sum, open, tick and edit in place, in two lines on a phone (data grid)
- ui/blocks/Board*: Kanban board whose cards move by mouse, finger, keys or menu (trello board)
- ui/blocks/ColumnsPicker: Choice of the visible table columns, remembered in the browser (hide columns)
- ui/blocks/FacetFilter*: List filter with a live count per value and one chip per property (filter chips)
- ui/blocks/SearchTable*: Live list with search, sorting, selection, row menu and pager (data table)

## Figures
- ui/BarList: Which are the largest: names, bars and amounts, sorted, with each one's share of the whole (leaderboard)
- ui/Chart: Lines, areas, steps or bars over time, above and below zero, with a reading and a table (graph)
- ui/Distribution: How long things took, one bar per length, with the lines most stay under and what is still open (histogram)
- ui/Figure: One number with its name and comparison, which says by how much your own action changed it (key figure)
- ui/Meter: An amount against its limit as a bar, with what is too much and what a change would do (budget, burn)
- ui/ProgressRing: One share of a whole as a ring, with its percentage and the amounts behind it (donut, gauge)
- ui/ShareBar: One whole divided into its parts to scale, every amount as text, each part a filter if you like (breakdown)
- ui/Sparkline: The course of one number as a small line or bars without axes, to stand beside it (mini chart)
- ui/StatusTile: One key figure on a card: what it was, a word when something is wrong, and the way to its list (kpi, metric)
- ui/blocks/Lanes: Rows on one time axis with bars that move, links that push, a now line and what each day adds up to (gantt chart)

## Overlays
- ui/Dialog: Modal window for a decision or a short form (confirm)
- ui/HoverCard: Who or what a name in the text is, beside the name, by hover, focus and tap (hover card)
- ui/Popover: Panel anchored to its trigger, the base of menus and pickers (flyout)
- ui/Sheet: Panel from the side, on phones from the bottom (drawer)
- ui/ShortcutSheet: Every key that works on this page, behind the question mark, with the switch for keys that act on their own (cheat sheet)
- ui/Tooltip: One plain sentence beside its trigger, on hover and focus (hover hint)

## Messages
- ui/EmptyState: What stands where content would stand, says why there is none and offers the one next step (empty state)
- ui/Skeleton: Placeholder in the shape of what is loading, and the way from it to the result (shimmer)
- ui/Toast: Short message after an action, with Undo where it helps (snackbar)
- ui/Banner: Notice that stands as long as its cause does, with what to do and one Button (alert)
- ui/blocks/ConnectionBanner*: Says what keeps the page from its server (network, server, session, version) and what still works (offline)
- ui/blocks/FeedbackCapture*: Report dialog that adds errors and environment, and shows what it sends (bug report)
- ui/blocks/JobProgress*: Background job with its progress, result, Cancel and Retry (progress bar)
- ui/blocks/NotificationInbox*: Bell with the unread count and a panel of the newest notifications (mark as read)
- ui/blocks/UpdateHint*: Notice that a newer version is deployed, with Reload (new version)
- ui/blocks/WhatsNew: Release notes in a dialog, once per user and version (announcement)

## Surfaces
- ui/Avatar: Who is meant, small: picture or initials of a person, a company or an agent, with presence (user picture)
- ui/AvatarGroup: Who belongs to one thing, as a few overlapping discs and "+3", with every name one press away (avatar stack)
- ui/Badge: A word or a number someone has to notice: a state, a count, a tag that can be taken away (chip, pill)
- ui/BrandPanel: Ground in the brand's colours with a drawn pattern (hero panel)
- ui/Card: One topic on one surface: title, actions, body, footer; as a whole a link when it has one (panel, box)
- ui/Disclosure: A row, or a small line in a text, that opens what belongs to it (accordion)
- ui/Icon: A Lucide icon by its name, in three sizes with one weight of line (symbol)

## Records
- ui/blocks/Activity: Who did what when on a record, by day, with old and new values and the comments in between (history)
- ui/blocks/ApprovalRoute: Who has to agree, in which order, whose turn it is and since when; compact for a table cell (sign-off)
- ui/blocks/Checklist: What has to be so before one can go on, with the way to settle it; or the plan of somebody at work (checks)
- ui/blocks/DecisionCard: A question one person has to answer, its values, who asks and until when, what follows, and the answer (approve)
- ui/blocks/DetailDrawer*: Side panel with one record, with previous and next through the list (quick view)
- ui/blocks/WorkflowStatus*: Lifecycle of a record with the steps that are allowed now (approval)

## Files
- ui/blocks/FileUpload*: Dropzone with progress, retry and the list of uploaded files (attachments)

## Agents
- ui/agent: Names the actions of a page, finds a target on screen and acts on it (app map)
- ui/AgentCursor: Visible pointer that carries out a plan on the page, step by step (drive mode)
- ui/Spotlight: Points at one thing on the page and says a sentence about it (coach mark)
- ui/blocks/AgentDock*: Chat with the app's agent, its steps and approvals, and guided plans (chatbot)
- ui/blocks/Tour: Leads a person through a plan, one step at a time, on the real page (product tour)

## Accounts
- ui/blocks/ApiKeyManager*: The user's API keys, with scopes, a secret shown once, and revoke (api tokens)
- ui/blocks/DevLogin: One-click sign-in as a test user, for development builds only (seed users)
- ui/blocks/ImpersonationBanner: The mode an administrator is in while acting as another user: who, how long, and the way out (impersonate)
- ui/blocks/LoginForm: Sign-in card with password, OIDC or GitHub, and a second factor (sign in)
- ui/session.ts*: Who is signed in, with login, logout, impersonation and the live pair (current user)

## Modules
- ui/amount.ts: Numbers read the way people write them, "1.234,5", "1234.5" or "45+44,25", as exact whole units (parse number)
- ui/beyond.ts: Whether an element has left the screen at the top or is still below it (stuck)
- ui/changed.ts: Shows people for a moment which values their own action changed, and stays quiet for everybody else's (difference)
- ui/changelog.ts: Parser for changelog files and the rule when to show the news
- ui/dates.ts: Days without a time, as text, so that no date slips by one in another time zone (plain date)
- ui/drag.ts: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into a place the piece defines (reorder)
- ui/due.ts: Until when something has to be done, in a person's words, and whether it is late (due date)
- ui/fit.ts: How many things of a row have room, measured, so the rest can stand behind a More (overflow)
- ui/focus.ts: Gives the keyboard focus a sensible place when the element that had it is gone (focus return)
- ui/format.ts: Dates, relative times, numbers, money and file sizes in the app's language (currency)
- ui/listbox.ts: What an option is, and what every list to choose from needs: keys, typed text, marked words, groups (listbox keys)
- ui/modal.ts: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled (focus trap)
- ui/now.ts: The app's clock, so that relative and running times stay true, change together and rest when nobody looks (current time)
- ui/OptionList: The open list behind Combobox, TokenField and ValuePicker, to build another picker on (option list)
- ui/place.ts: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor (positioning)
- ui/shortcuts.ts: Every key of the app in one registry: silent in fields and under dialogs, listed behind the question mark (hotkey)
- ui/steady.ts: A second press never runs the action that took the first one's place (double click)
- ui/submit.ts: One call behind a form or a button, sent once, with every failure as a sentence where it belongs (submit form)
- ui/swipe.ts: Something a finger pushes away, a sheet down, a toast to the side, or lets go so that it comes back (pull down)
- ui/theme.ts: Light, dark or the system's theme, remembered per user (dark mode)
- ui/tokens.css: What each design token is for, what a look must set, and the shared movements and letters (colour, font)
- ui/undo.ts: A history of what people did, taken back from a toast or with Ctrl or Cmd and Z, a bulk change in one step (redo, ctrl z)

## Pages
- pages/Changelog: Release notes page with every version and what changed in it (all changes)
- pages/Dashboard*: Start page with key figures, orders per day, newest orders and jobs (home page)
- pages/DetailPage*: One record with its fields, state, related list and Delete (record page)
- pages/Directory*: Records as cards, with tabs, search and pages (card grid)
- pages/FigureDashboard*: Start page around one leading figure, without cards (revenue page)
- pages/ListPage*: All records of one kind, with tabs, filters, bulk actions and a drawer (table page)
- pages/LoginPage: Sign-in, signed-out and change-password screens (logout)
- pages/MosaicDashboard*: Start page of unlike tiles on one grid, with one that leads (bento grid)
- pages/SettingsPage*: Settings in tabs, each card with its own Save, and a danger zone (preferences)

## Patterns
- patterns/adding-to-an-app-that-exists.md: One piece on one page of an app with its own styles, without setting a whole project up (existing app)
- patterns/adding-the-in-app-agent.md: Giving an application its own agent, on the page and on the server (assistant)
- patterns/building-a-form.md: Edit and create forms, their errors, and which control for which choice (validation)
- patterns/building-a-list-page.md: A list page from top to bottom, with its data flow, states and deleting
- patterns/building-a-settings-page.md: Settings as one small form per topic, each with its own Save (preferences)
- patterns/choosing-a-look.md: Which look for which product, and the pages and fonts that go with it (theme, brand)
- patterns/file-uploads-and-jobs.md: Uploads, background jobs and how both report back (import)
- patterns/login-and-session.md: Sign-in, sign-out, the route guard and impersonation, start to end (oidc, sso)
- patterns/showing-a-change.md: What moves when something changes, for how long, and what never moves (animation)
- patterns/showing-figures.md: Which figure answers which question, and where its numbers come from (kpi, trend)
- patterns/showing-live-data.md: Loading, failed, empty and stale data, lists and running clocks (websocket)
- patterns/working-without-a-backend.md: Clickable data in the browser until there is a server, then one file changes and no page (mock data)

## Not here, use this
- tags input, multi combobox, token field: Checkboxes in a `Field` with `group`, above a list `FacetFilter`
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
