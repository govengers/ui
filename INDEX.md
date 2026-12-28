# INDEX

Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in
brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for
`ui/format.ts` it is `ui/format.md`): read it before the code. `*` reads live data over livewire. No match here:
`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.

## Frame
- ui/Tabs: Row of tabs with optional counts, as buttons or as router links (sub navigation, counted tabs)
- ui/AppShell: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock (sidebar, navbar, app layout)
- ui/Breadcrumb: Where a page stands, from the top down, in one line at every width (breadcrumbs, path, hierarchy)
- ui/NavList: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels (side navigation, nav list)
- ui/Page: The content column of a page: its width, margins and rhythm, or panes that fill the screen (container, page width)
- ui/PageHeader: The head of a page: the way up, title and status, facts, actions that fold, views, and a bar that stays (heading, back link)
- ui/blocks/CommandPalette*: Cmd+K dialog that finds records and runs actions by name (quick search, global search)

## Actions
- ui/Button: Button in five variants, also as a link, a toggle or an icon alone, with busy, done and why it is off (submit, call to action)
- ui/CopyButton: Button that copies one value and says whether it worked (clipboard, share link)
- ui/Kbd: The keys of a shortcut as caps, with the words of this computer's keyboard (keyboard key, shortcut hint)
- ui/Menu: List of actions behind one button, for table rows, cards and the top bar (dropdown, kebab menu)
- ui/SegmentedControl: Two to five short choices side by side, one of them on, with a marker that slides (segmented control)
- ui/SplitButton: Button for the usual way to do something, with the other ways to do it behind a chevron (split button, more ways)
- ui/ActionBar: Save and Cancel of a form, in reach at the bottom while there is something to save (save bar, sticky footer)

## Input
- ui/Calendar: One or two months to choose a day or a range from, with marks, closed days and week numbers (date picker, month view)
- ui/Checkbox: A box to tick, with its label and an optional line under it; one yes or no, or any number of a few (tick box, multi select)
- ui/Combobox: One value out of a long list, found by typing, also on the server (autocomplete, typeahead)
- ui/DateField: A date typed the way people write it, or chosen in a calendar (date field, date input)
- ui/Field: Label, hint, error and count around one form control, and the place where every form says what is wrong (form field, validation error)
- ui/Input: One line of text, an email, a password, a date or a search, as high as the Button beside it (text field, search box)
- ui/RadioGroup: One choice out of up to about five, all in view, as a list or as cards with a price or a picture (radio buttons, single choice)
- ui/Select: Native dropdown for one value out of a short list (picker, enum field)
- ui/Slider: A number between two ends set by dragging, or two of them for a range, with its value beside it (range slider, range input)
- ui/Switch: On and off for a setting that applies at once, with the wait and the refusal of the server (toggle, feature flag, on off)
- ui/Textarea: Multi-line text field that grows with its content (comment box, notes)
- ui/TimeField: A time of the day typed the way people write it, in the notation of the page (time field, time input)
- ui/blocks/DetailForm: Edit form of one record as a card, with loading, errors, Cancel and Save (edit record, unsaved changes)
- ui/blocks/LiveForm*: State of an edit form over a live record that saves only touched fields (useLiveForm, dirty form)
- ui/blocks/Markdown*: Markdown editor with toolbar, images and mentions, and a safe viewer (rich text, comment box)
- ui/blocks/RangePicker: Time range, as quick choices or with a start and an end (date range, period, from to)
- ui/blocks/Stepper: Form in several steps with a step list, Back, Continue and Finish (wizard, multi-step form)

## Lists
- ui/Pagination: Pager with range and page size, or previous and next without a total (rows per page, load more)
- ui/Table: Data table with sorting, selection, row actions, and cards when narrow (data grid, sortable columns)
- ui/blocks/Board*: Kanban board whose cards move by mouse, touch, keyboard or menu (trello board, task board)
- ui/blocks/ColumnsPicker: Choice of the visible table columns, remembered in the browser (column chooser, hide columns)
- ui/blocks/FacetFilter*: List filter with a live count per value and one chip per property (filter chips, faceted search)
- ui/blocks/SearchTable*: Live list with search, sorting, selection, row menu and pager (data table, live table)

## Figures
- ui/BarList: Ranked values as rows, each with a bar for its size (leaderboard, top list)
- ui/Chart: Lines, areas, steps or bars over time, above and below zero, with a reading and a table (graph, time series, diagram)
- ui/Distribution: How long things took, one bar per length, with the lines most stay under and what is still open (histogram, percentile)
- ui/Figure: One number with its name and comparison, which says by how much your own action changed it (key figure, kpi, big number)
- ui/Meter: An amount against its limit as a bar, with what is too much and what a change would do (budget, quota, capacity)
- ui/ProgressRing: One share of a whole as a ring with its percentage (donut, gauge, quota)
- ui/ShareBar: One whole divided into its parts to scale, every amount as text, each part a filter if you like (breakdown, part of a whole)
- ui/Sparkline: The course of one number as a small line or bars without axes, to stand beside it (mini chart, trend in a tile)
- ui/blocks/StatusTile: One key figure with its unit, change against a period, and state (kpi, stat card, metric, lamp)

## Overlays
- ui/Dialog: Modal window for a decision or a short form (confirm, popup, alert dialog)
- ui/Popover: Panel anchored to its trigger, the base of menus and pickers (dropdown panel, flyout)
- ui/Sheet: Panel from the side, on phones from the bottom (drawer, side panel)
- ui/ShortcutSheet: Every key that works on this page, behind the question mark, with the switch for keys that act on their own (keyboard shortcuts dialog)
- ui/Tooltip: One plain sentence beside its trigger, on hover and focus (hover hint, help text)

## Messages
- ui/EmptyState: What stands where content would stand, says why there is none and offers the one next step (empty state, no results, 404)
- ui/Skeleton: Placeholder in the shape of what is loading, and the way from it to the result (loading state, shimmer)
- ui/Toast: Short message after an action, with Undo where it helps (snackbar, notification)
- ui/Banner: Notice that stands as long as its cause does, with what to do and one Button (alert, callout, stale data)
- ui/blocks/ConnectionBanner*: Says what keeps the page from its server (network, server, session, version) and what still works (offline, reconnecting)
- ui/blocks/FeedbackCapture*: Report dialog that adds errors and environment, and shows what it sends (bug report, support request)
- ui/blocks/JobProgress*: Background job with its progress, result, Cancel and Retry (progress bar, job progress)
- ui/blocks/NotificationInbox*: Bell with the unread count and a panel of the newest notifications (mark as read, mentions)
- ui/blocks/UpdateHint*: Notice that a newer version is deployed, with Reload (new version, stale bundle)
- ui/blocks/WhatsNew: Release notes in a dialog, once per user and version (changelog dialog, whats new)

## Surfaces
- ui/Avatar: Picture or initials of a person, with presence (profile picture)
- ui/Badge: A word or a number someone has to notice: a state, a count, a tag that can be taken away (chip, pill, status dot)
- ui/BrandPanel: Ground in the brand's colours with a drawn pattern (hero panel, sign-in artwork)
- ui/Card: One topic on one surface: title, actions, body, footer; as a whole a link when it has one (panel, box, tile, link card)
- ui/Icon: A Lucide icon by its name, in three sizes with one weight of line (symbol, glyph, pictogram)

## Records
- ui/blocks/Activity: Who did what when on a record, by day, with old and new values and the comments in between (activity feed, history)
- ui/blocks/ApprovalRoute: Who has to agree, in which order, whose turn it is and since when; compact for a table cell (approval chain, sign-off)
- ui/blocks/DetailDrawer*: Side panel with one record, with previous and next through the list (quick view, row detail)
- ui/blocks/WorkflowStatus*: Lifecycle of a record with the steps that are allowed now (state machine, approval)

## Files
- ui/blocks/FileUpload*: Dropzone with progress, retry and the list of uploaded files (drag and drop upload)

## Agents
- ui/agent: Types and registry of the actions an agent can run on a page (action registry, app map)
- ui/AgentCursor: Visible pointer that carries out a plan on the page, step by step (drive mode, autopilot)
- ui/Spotlight: Highlight around one element with a note, Back and Next (product tour, coach mark)
- ui/blocks/AgentDock*: Chat with the app's agent, its steps and approvals, and guided plans (chatbot, assistant, approve)

## Accounts
- ui/blocks/ApiKeyManager*: The user's API keys, with scopes, a secret shown once, and revoke (api tokens, create api key)
- ui/blocks/DevLogin: One-click sign-in as a test user, for development builds only (seed users, switch test user)
- ui/blocks/ImpersonationBanner: The mode an administrator is in while acting as another user: who, how long, and the way out (impersonate, view as)
- ui/blocks/LoginForm: Sign-in card with password, OIDC or GitHub, and a second factor (sign in, two-factor, log in)
- ui/session.ts*: Who is signed in, with login, logout, impersonation and the live pair (current user, who am i)

## Modules
- ui/beyond.ts: Whether an element has left the screen at the top or is still below it (scroll position, stuck)
- ui/changed.ts: Shows people for a moment which values their own action changed, and stays quiet for everybody else's (highlight change, difference)
- ui/changelog.ts: Parser for changelog files and the rule when to show the news (release notes)
- ui/dates.ts: Days without a time, as text, so that no date slips by one in another time zone (date without time, add days)
- ui/drag.ts: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into a place the piece defines (drag and drop, reorder)
- ui/due.ts: Until when something has to be done, in a person's words, and whether it is late (due date, deadline, overdue)
- ui/fit.ts: How many things of a row have room, measured, so the rest can stand behind a More (overflow, overflow menu)
- ui/focus.ts: Gives the keyboard focus a sensible place when the element that had it is gone (focus after delete, next row)
- ui/format.ts: Dates, relative times, numbers, money and file sizes in the app's language (currency, percent, duration)
- ui/listbox.ts: Arrow keys, text match and marked words for a list under a text field (active option, listbox keys)
- ui/modal.ts: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled (modal behaviour, focus trap)
- ui/now.ts: The app's clock, so that relative and running times stay true, change together and rest when nobody looks (current time, relative time)
- ui/place.ts: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor (anchored panel, positioning)
- ui/shortcuts.ts: Every key of the app in one registry: silent in fields and under dialogs, listed behind the question mark (keyboard shortcut, hotkey)
- ui/submit.ts: One call behind a form or a button, sent once, with every failure as a sentence where it belongs (submit form, form errors)
- ui/swipe.ts: Something a finger pushes away, a sheet down, a toast to the side, or lets go so that it comes back (swipe to dismiss, pull down)
- ui/theme.ts: Light, dark or the system's theme, remembered per user (dark mode, theme toggle)
- ui/tokens.css: What each design token is for, what a look must set, and the shared movements and letters (colour, theme, spacing, font)
- ui/undo.ts: A history of what people did, taken back from a toast or with Ctrl or Cmd and Z, a bulk change in one step (redo, take back, ctrl z)

## Pages
- pages/Changelog: Release notes page with every version and what changed in it (version history, all changes)
- pages/Dashboard*: Start page with key figures, orders per day, newest orders and jobs (home page, overview, metrics)
- pages/DetailPage*: One record with its fields, state, related list and Delete (record page, customer page)
- pages/Directory*: Records as cards, with tabs, search and pages (card grid, gallery)
- pages/FigureDashboard*: Start page around one leading figure, without cards (headline figure)
- pages/ListPage*: All records of one kind, with tabs, filters, bulk actions and a drawer (customers list, table page)
- pages/LoginPage: Sign-in, signed-out and change-password screens (logout, session expired)
- pages/MosaicDashboard*: Start page of unlike tiles on one grid, with one that leads (bento grid, overview)
- pages/SettingsPage*: Settings in tabs, each card with its own Save, and a danger zone (preferences, profile page)

## Patterns
- patterns/adding-to-an-app-that-exists.md: One piece on one page of an app with its own styles, without setting a whole project up (existing app, migrate, alias)
- patterns/adding-the-in-app-agent.md: Giving an application its own agent, on the page and on the server (assistant, chatbot, app map)
- patterns/building-a-form.md: Edit and create forms, their errors, and which control for which choice (validation, field errors)
- patterns/building-a-list-page.md: A list page from top to bottom, with its data flow, states and deleting (search and filter)
- patterns/building-a-settings-page.md: Settings as one small form per topic, each with its own Save (preferences, profile page)
- patterns/choosing-a-look.md: Which look for which product, and the pages and fonts that go with it (theme, brand, preset)
- patterns/file-uploads-and-jobs.md: Uploads, background jobs and how both report back (import, export, attachments)
- patterns/login-and-session.md: Sign-in, sign-out, the route guard and impersonation, start to end (oidc, sso, two-factor)
- patterns/showing-a-change.md: What moves when something changes, for how long, and what never moves (animation, motion)
- patterns/showing-figures.md: Which figure answers which question, and where its numbers come from (kpi, which chart, pie chart)
- patterns/showing-live-data.md: Loading, failed, empty and stale data, lists and running clocks (websocket, real-time, loader)
- patterns/working-without-a-backend.md: Clickable data in the browser until there is a server, then one file changes and no page (mock data, prototype, api.ts)

## Not here, use this
- accordion, collapsible, disclosure: the native `<details>` and `<summary>`
- tags input, multi combobox, token field: Checkboxes in a `Field` with `group`, above a list `FacetFilter`
- color picker, colour picker: the native `<input type="color">`
- rating, stars: `RadioGroup`
- wysiwyg editor: `Markdown`, with toolbar and preview
- tree, tree view, folder tree: one `ListPage` per level, the parent as its filter
- infinite scroll, virtual list: `Pagination`, with `cursor` for long lists
- carousel, slideshow: `Card`s in a grid with `Pagination`, nothing hidden
- gantt, calendar view, schedule: a `Table` with start and end
- split view, resizable panels: a list with its `DetailDrawer`
- hover card: `Popover`, opened by a press
- divider, separator: space first, else a border in `--ui-border`
- stack, flex, layout grid: CSS with `gap: var(--ui-space-4)`; there are no layout components
- map, video player, code editor, spreadsheet: a library of its own, dressed in the `--ui-*` tokens
- hero, pricing table, testimonials: none, the collection has no marketing pages
