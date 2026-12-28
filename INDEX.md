# INDEX

Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in
brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for
`ui/format.ts` it is `ui/format.md`): read it before the code. `*` reads live data over livewire. No match here:
`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.

## Frame
- ui/Tabs: Row of tabs with optional counts, as buttons or as router links (sub navigation, segmented navigation, tab list)
- ui/AppShell: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock (sidebar, navbar, app layout, bottom tabs)
- ui/Breadcrumb: Where a page stands, from the top down, in one line at every width (breadcrumbs, path, hierarchy, parent page)
- ui/NavList: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels (side navigation, nav list, chat history, folders)
- ui/Page: The content column of a page: its width, margins and rhythm, or panes that fill the screen (container, page width, page root, split panes)
- ui/PageHeader: The head of a page: the way up, title and status, facts, actions that fold, views, and a bar that stays (heading, back link, page actions, page title)
- ui/blocks/CommandPalette*: Cmd+K dialog that finds records and runs actions by name (quick search, global search, ctrl k, jump to)

## Actions
- ui/Button: Button in four variants, also as a link or with an icon alone (submit, call to action, icon button, busy button)
- ui/CopyButton: Button that copies one value and says whether it worked (clipboard, share link, copy button, copy link)
- ui/Kbd: The keys of a shortcut as caps, with the words of this computer's keyboard (keyboard key, shortcut hint, key cap, ctrl, cmd)
- ui/Menu: List of actions behind one button, for table rows, cards and the top bar (dropdown, kebab menu, context menu, row actions)
- ui/ActionBar: Save and Cancel of a form, in reach at the bottom while there is something to save (save bar, sticky footer, form actions)

## Input
- ui/Checkbox: A box to tick, with its label and an optional line under it; one yes or no, or any number of a few (tick box, multi select, opt in, select all)
- ui/Combobox: One value out of a long list, found by typing, also on the server (autocomplete, typeahead, searchable select)
- ui/Field: Label, hint and error around one form control (form field, validation error, helper text)
- ui/Input: One-line field for text, email, password, number, date, time or search (text field, search box, date input, text input)
- ui/RadioGroup: One choice out of up to about five, with all options in view (radio buttons, single choice, radio group)
- ui/Select: Native dropdown for one value out of a short list (picker, enum field, choose one, page size select)
- ui/Switch: On and off for a setting that applies at once (toggle, feature flag, on off, enable setting)
- ui/Textarea: Multi-line text field that grows with its content (comment box, notes, description input)
- ui/blocks/DetailForm: Edit form of one record as a card, with loading, errors, Cancel and Save (edit record, unsaved changes, record form)
- ui/blocks/LiveForm*: State of an edit form over a live record that saves only touched fields (useLiveForm, dirty form, unsaved changes)
- ui/blocks/Markdown*: Markdown editor with toolbar, images and mentions, and a safe viewer (rich text, comment box, task list, paste image)
- ui/blocks/RangePicker: Time range, as quick choices or with a start and an end (date range, period, time filter, last 7 days)
- ui/blocks/Stepper: Form in several steps with a step list, Back, Continue and Finish (wizard, multi-step form, onboarding flow)

## Lists
- ui/Pagination: Pager with range and page size, or previous and next without a total (rows per page, cursor pagination, load more)
- ui/Table: Data table with sorting, selection, row actions, and cards when narrow (data grid, sortable columns, bulk actions, list)
- ui/blocks/Board*: Kanban board whose cards move by mouse, touch, keyboard or menu (trello board, task board, drag and drop cards)
- ui/blocks/ColumnsPicker: Choice of the visible table columns, remembered in the browser (column chooser, hide columns, column picker)
- ui/blocks/FacetFilter*: List filter with a live count per value and one chip per property (filter chips, faceted search, url filter)
- ui/blocks/SearchTable*: Live list with search, sorting, selection, row menu and pager (data table, live table, list toolbar, list page)

## Figures
- ui/BarList: Ranked values as rows, each with a bar for its size (leaderboard, top list, breakdown by category)
- ui/Chart: Line or stacked bar chart over time, with a readout and its data table (graph, time series, counts per day, diagram)
- ui/ProgressRing: One share of a whole as a ring with its percentage (donut, gauge, quota, completion rate)
- ui/Sparkline: Small line without axes that shows the course of one number (mini chart, trend in a tile, small trend line)
- ui/TrendChart: One series over time as a line with its area, or as bars (revenue per month, graph, line chart, bar chart)
- ui/blocks/StatusTile: One key figure with its unit, change against a period, and state (kpi, stat card, metric, delta, status tile, lamp)

## Overlays
- ui/Dialog: Modal window for a decision or a short form (confirm, popup, alert dialog, confirmation)
- ui/Popover: Panel anchored to its trigger, the base of menus and pickers (dropdown panel, flyout, filter panel, popup)
- ui/Sheet: Panel from the side, on phones from the bottom (drawer, side panel, slide-over, bottom sheet)
- ui/ShortcutSheet: Every key that works on this page, behind the question mark, with the switch for keys that act on their own (keyboard shortcuts dialog, shortcut list, help)
- ui/Tooltip: One plain sentence beside its trigger, on hover and focus (hover hint, help text, help on hover, hover text)

## Messages
- ui/EmptyState: Message where a list is empty, with the one next step (no results, zero state, not found, empty state)
- ui/Skeleton: Placeholder in the shape of content that is still loading (shimmer, loading state, loader, spinner)
- ui/Toast: Short message after an action, with Undo where it helps (snackbar, notification, flash message)
- ui/Banner: Full-width notice for a state that lasts, with one action (alert, callout, maintenance notice, stale data)
- ui/blocks/ConnectionBanner*: Says what keeps the page from its server (network, server, session, version) and what still works (offline, reconnecting, socket status)
- ui/blocks/FeedbackCapture*: Report dialog that adds errors and environment, and shows what it sends (bug report, support request, screenshot)
- ui/blocks/JobProgress*: Background job with its progress, result, Cancel and Retry (progress bar, long running task, export progress)
- ui/blocks/NotificationInbox*: Bell with the unread count and a panel of the newest notifications (mark as read, mentions, notification bell)
- ui/blocks/UpdateHint*: Notice that a newer version is deployed, with Reload (new version, reload to update, stale bundle)
- ui/blocks/WhatsNew: Release notes in a dialog, once per user and version (changelog dialog, announcement, whats new)

## Surfaces
- ui/Avatar: Picture or initials of a person, with presence (profile picture, online status, user picture)
- ui/Badge: Small label for a status, a count or a tag (chip, pill, status dot, status label)
- ui/BrandPanel: Ground in the brand's colours with a drawn pattern (hero panel, sign-in artwork, background pattern)
- ui/Card: Surface with an optional title, actions and footer (panel, box, tile, link card, section container)
- ui/Icon: A Lucide icon by its name, in three sizes with one weight of line (symbol, glyph, pictogram, spinner)

## Records
- ui/blocks/DetailDrawer*: Side panel with one record, with previous and next through the list (quick view, row detail, detail drawer)
- ui/blocks/WorkflowStatus*: Lifecycle of a record with the steps that are allowed now (state machine, approval, status history)

## Files
- ui/blocks/FileUpload*: Dropzone with progress, retry and the list of uploaded files (drag and drop upload, attachments, file picker)

## Agents
- ui/agent: Types and registry of the actions an agent can run on a page (action registry, app map, useAgentAction)
- ui/AgentCursor: Visible pointer that carries out a plan on the page, step by step (drive mode, autopilot, do it for me)
- ui/Spotlight: Highlight around one element with a note, Back and Next (product tour, coach mark, walkthrough)
- ui/blocks/AgentDock*: Chat with the app's agent, its steps and approvals, and guided plans (chatbot, assistant, streaming reply, tool calls)

## Accounts
- ui/blocks/ApiKeyManager*: The user's API keys, with scopes, a secret shown once, and revoke (api tokens, personal access tokens, revoke key)
- ui/blocks/DevLogin: One-click sign-in as a test user, for development builds only (seed users, switch test user, dev login)
- ui/blocks/ImpersonationBanner: The mode an administrator is in while acting as another user: who, how long, and the way out (impersonate, view as, support mode, act as user)
- ui/blocks/LoginForm: Sign-in card with password, OIDC or GitHub, and a second factor (sign in, two-factor, sso button, oidc login)
- ui/session.ts*: Who is signed in, with login, logout, impersonation and the live pair (current user, who am i, sign out, livewire pair)

## Modules
- ui/beyond.ts: Whether an element has left the screen at the top or is still below it (scroll position, stuck, sticky state)
- ui/changed.ts: Shows people for a moment which values their own action changed, and stays quiet for everybody else's (highlight change, value changed, changed total)
- ui/changelog.ts: Parser for changelog files and the rule when to show the news (release notes, version history, parse changelog)
- ui/drag.ts: Picks up one thing or a selection by mouse, pen, finger or keys, and puts it into a place the piece defines (drag and drop, reorder, sortable list, move rows)
- ui/fit.ts: How many things of a row have room, measured, so the rest can stand behind a More (overflow, overflow menu, priority plus)
- ui/focus.ts: Gives the keyboard focus a sensible place when the element that had it is gone (focus after delete, focus return, focus lost)
- ui/format.ts: Dates, relative times, numbers, money and file sizes in the app's language (currency, percent, duration, bytes, intl)
- ui/listbox.ts: Arrow keys, text match and marked words for a list under a text field (active option, filter options, highlight match)
- ui/modal.ts: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled (modal behaviour, focus trap, scroll lock, escape)
- ui/now.ts: The app's clock, so that relative and running times stay true, change together and rest when nobody looks (current time, relative time, timer, elapsed time)
- ui/place.ts: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor (anchored panel, positioning, flip, floating)
- ui/shortcuts.ts: Every key of the app in one registry: silent in fields and under dialogs, listed behind the question mark (keyboard shortcut, hotkey, key binding, sequence)
- ui/submit.ts: One call behind a form or a button, sent once, with every failure as a sentence where it belongs (submit form, form errors, validation, retry)
- ui/theme.ts: Light, dark or the system's theme, remembered per user (dark mode, theme toggle, color scheme)
- ui/tokens.css: What each design token is for, what a look must set, and the shared movements and letters (colour, theme, spacing, font, radius, shadow)
- ui/undo.ts: A history of what people did, taken back from a toast or with Ctrl or Cmd and Z, a bulk change in one step (redo, take back, ctrl z, inverse, bulk undo)

## Pages
- pages/Changelog: Release notes page with every version and what changed in it (version history, whats new page, changelog page)
- pages/Dashboard*: Start page with key figures, orders per day, newest orders and jobs (home page, overview, kpi tiles, recent activity)
- pages/DetailPage*: One record with its fields, state, related list and Delete (record page, customer page, inline edit)
- pages/Directory*: Records as cards, with tabs, search and pages (card grid, gallery, people list, contact cards)
- pages/FigureDashboard*: Start page around one leading figure, without cards (headline figure, single metric, revenue page)
- pages/ListPage*: All records of one kind, with tabs, filters, bulk actions and a drawer (customers list, table page, overview page)
- pages/LoginPage: Sign-in, signed-out and change-password screens (logout, session expired, authentication)
- pages/MosaicDashboard*: Start page of unlike tiles on one grid, with one that leads (bento grid, operations overview)
- pages/SettingsPage*: Settings in tabs, each card with its own Save, and a danger zone (preferences, profile page, notification settings)

## Patterns
- patterns/adding-to-an-app-that-exists.md: One piece on one page of an app with its own styles, without setting a whole project up (existing app, add to a project, migrate, main.ts)
- patterns/adding-the-in-app-agent.md: Giving an application its own agent, on the page and on the server (assistant, chatbot, guide mode, drive mode)
- patterns/building-a-form.md: Edit and create forms, their errors, and which control for which choice (validation, field errors, inline edit, edit form)
- patterns/building-a-list-page.md: A list page from top to bottom, with its data flow, states and deleting (search and filter, table of records)
- patterns/building-a-settings-page.md: Settings as one small form per topic, each with its own Save (preferences, profile page, configuration page)
- patterns/choosing-a-look.md: Which look for which product, and the pages and fonts that go with it (theme, brand, preset, visual style)
- patterns/file-uploads-and-jobs.md: Uploads, background jobs and how both report back (import, export, attachments, upload a file)
- patterns/login-and-session.md: Sign-in, sign-out, the route guard and impersonation, start to end (oidc, sso, two-factor, api keys, sign in, logout)
- patterns/showing-a-change.md: What moves when something changes, for how long, and what never moves (animation, motion, transition, reduced motion)
- patterns/showing-figures.md: Which figure answers which question, and where its numbers come from (kpi, which chart, pie chart, report page, trend)
- patterns/showing-live-data.md: Loading, failed, empty and stale data, lists and running clocks (websocket, real-time, optimistic update, loader)
- patterns/working-without-a-backend.md: Clickable data in the browser until there is a server, then one file changes and no page (mock data, prototype, fake server, sample data)

## Not here, use this
- accordion, collapsible, disclosure: the native `<details>` and `<summary>`
- segmented control, button group, toggle group: `Tabs` for views, `RadioGroup` for a value
- split button: a `Button` beside a `Menu`
- date picker, calendar: `Input` with `type="date"`, for a period `RangePicker`
- slider, range slider: `Input` with `type="number"`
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
