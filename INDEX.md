# INDEX

Generated from the cards by `just index`, do not edit. A line gives the folder, what the piece is and, in
brackets, other words for it. The card `<Name>.md` in the folder is the contract (`ui/Button/Button.md`, for
`ui/format.ts` it is `ui/format.md`): read it before the code. `*` reads live data over livewire. No match here:
`grep -ril "<word>" ui pages patterns --include="*.md"`, then the last list.

## Frame
- ui/Tabs: Row of tabs with optional counts, as buttons or as router links (sub navigation, segmented navigation, counted tabs, tab list)
- ui/AppShell: The frame of an application: brand, areas, its own list, the person, banners, the page and a dock (sidebar, navbar, app layout, bottom tabs, navigation rail)
- ui/NavList: The entries of a navigation, loose or in groups that fold, with counts, signs and one mark that travels (side navigation, nav list, chat history, conversations)
- ui/Page: Content column of a page with padding, width and vertical rhythm (container, page width, page root)
- ui/PageHeader: Page title with subtitle, back link, page actions and a row for tabs (heading, page header, counted tabs row, loading title)
- ui/blocks/CommandPalette*: Cmd+K dialog that finds records and runs actions by name (quick search, global search, ctrl k, jump to, cmd k)

## Actions
- ui/Button: Button in four variants, also as a link or with an icon alone (submit, call to action, icon button, busy button)
- ui/CopyButton: Button that copies one value and says whether it worked (clipboard, share link, copy button, copy to clipboard)
- ui/Menu: List of actions behind one button, for table rows, cards and the top bar (dropdown, kebab menu, context menu, row actions, user menu)
- ui/ActionBar: Save and Cancel of a form, in reach at the bottom while it scrolls (save bar, sticky footer, form actions, sticky bottom bar)

## Input
- ui/Checkbox: Native checkbox with its own label and an optional description (tick box, multi select, opt in, select all, accept terms)
- ui/Combobox: One value out of a long list, found by typing, also on the server (autocomplete, typeahead, searchable select, customer picker)
- ui/Field: Label, hint and error around one form control (form field, validation error, helper text, required)
- ui/Input: One-line field for text, email, password, number, date, time or search (text field, search box, date input, text input, number input)
- ui/RadioGroup: One choice out of up to about five, with all options in view (radio buttons, single choice, radio group, choose one)
- ui/Select: Native dropdown for one value out of a short list (picker, enum field, choose one, page size select)
- ui/Switch: On and off for a setting that applies at once (toggle, feature flag, on off, enable setting)
- ui/Textarea: Multi-line text field that grows with its content (comment box, notes, description input, autosize textarea)
- ui/blocks/DetailForm: Edit form of one record as a card, with loading, errors, Cancel and Save (edit record, unsaved changes, record form, detail form)
- ui/blocks/LiveForm*: State of an edit form over a live record that saves only touched fields (useLiveForm, dirty form, unsaved changes, edit conflict)
- ui/blocks/Markdown*: Markdown editor with toolbar, images and mentions, and a safe viewer (rich text, comment box, task list, render markdown, preview)
- ui/blocks/RangePicker: Time range, as quick choices or with a start and an end (date range, period, time filter, last 7 days, range picker)
- ui/blocks/Stepper: Form in several steps with a step list, Back, Continue and Finish (wizard, multi-step form, onboarding flow, checkout steps)

## Lists
- ui/Pagination: Pager with range and page size, or previous and next without a total (rows per page, cursor pagination, load more, next page)
- ui/Table: Data table with sorting, selection, row actions, and cards when narrow (data grid, sortable columns, bulk actions, sticky header)
- ui/blocks/Board*: Kanban board whose cards move by mouse, touch, keyboard or menu (trello board, task board, drag and drop cards, move card)
- ui/blocks/ColumnsPicker: Choice of the visible table columns, remembered in the browser (column chooser, hide columns, column picker, show columns)
- ui/blocks/FacetFilter*: List filter with a live count per value and one chip per property (filter chips, faceted search, url filter, facet filter)
- ui/blocks/SearchTable*: Live list with search, sorting, selection, row menu and pager (data table, live table, list toolbar, search table)

## Figures
- ui/BarList: Ranked values as rows, each with a bar for its size (leaderboard, top list, breakdown by category, bar list)
- ui/Chart: Line or stacked bar chart over time, with a readout and its data table (graph, time series, counts per day, diagram, line chart)
- ui/ProgressRing: One share of a whole as a ring with its percentage (donut, gauge, quota, completion rate, progress ring)
- ui/Sparkline: Small line without axes that shows the course of one number (mini chart, trend in a tile, small trend line)
- ui/TrendChart: One series over time as a line with its area, or as bars (revenue per month, graph, line chart, bar chart, sparkline)
- ui/blocks/StatusTile: One key figure with its unit, change against a period, and state (kpi, stat card, metric, delta, status tile, dashboard tile)

## Overlays
- ui/Dialog: Modal window for a decision or a short form (confirm, popup, alert dialog, confirmation, delete confirm)
- ui/Popover: Panel anchored to its trigger, the base of menus and pickers (dropdown panel, flyout, filter panel, anchored panel, popup)
- ui/Sheet: Panel from the side, on phones from the bottom (drawer, side panel, slide-over, bottom sheet, detail panel)
- ui/Tooltip: One plain sentence beside its trigger, on hover and focus (hover hint, help text, help on hover, describe a button)

## Messages
- ui/EmptyState: Message where a list is empty, with the one next step (no results, zero state, not found, empty state, empty list)
- ui/Skeleton: Placeholder in the shape of content that is still loading (shimmer, loading state, loader, spinner, loading placeholder)
- ui/Toast: Short message after an action, with Undo where it helps (snackbar, notification, flash message, saved message)
- ui/Banner: Full-width notice for a state that lasts, with one action (alert, callout, maintenance notice, error with retry)
- ui/blocks/ConnectionBanner*: Notice while the live connection is lost or has ended (offline, reconnecting, socket status, connection banner)
- ui/blocks/FeedbackCapture*: Report dialog that adds errors and environment, and shows what it sends (bug report, support request, screenshot, report a bug)
- ui/blocks/JobProgress*: Background job with its progress, result, Cancel and Retry (progress bar, long running task, export progress, cancel job)
- ui/blocks/NotificationInbox*: Bell with the unread count and a panel of the newest notifications (mark as read, mentions, notification bell, mark all read)
- ui/blocks/UpdateHint*: Notice that a newer version is deployed, with Reload (new version, reload to update, stale bundle, refresh the app)
- ui/blocks/WhatsNew: Release notes in a dialog, once per user and version (changelog dialog, announcement, whats new, new version)

## Surfaces
- ui/Avatar: Picture or initials of a person, with presence (profile picture, online status, user picture, unknown person)
- ui/Badge: Small label for a status, a count or a tag (chip, pill, status dot, status label)
- ui/BrandPanel: Ground in the brand's colours with a drawn pattern (hero panel, sign-in artwork, background pattern, brand panel)
- ui/Card: Surface with an optional title, actions and footer (panel, box, tile, link card, section container)
- ui/Icon: A Lucide icon by its name, in three sizes with one weight of line (symbol, glyph, pictogram, spinner)

## Records
- ui/blocks/DetailDrawer*: Side panel with one record, with previous and next through the list (quick view, row detail, detail drawer, record drawer)
- ui/blocks/WorkflowStatus*: Lifecycle of a record with the steps that are allowed now (state machine, approval, status history, timeline)

## Files
- ui/blocks/FileUpload*: Dropzone with progress, retry and the list of uploaded files (drag and drop upload, attachments, file picker, file upload)

## Agents
- ui/agent: Types and registry of the actions an agent can run on a page (action registry, app map, useAgentAction, agent actions)
- ui/AgentCursor: Visible pointer that carries out a plan on the page, step by step (drive mode, autopilot, do it for me, agent cursor)
- ui/Spotlight: Highlight around one element with a note, Back and Next (product tour, coach mark, walkthrough, onboarding)
- ui/blocks/AgentDock*: Chat with the app's agent, its steps and approvals, and guided plans (chatbot, assistant, streaming reply, tool calls, agent dock)

## Accounts
- ui/blocks/ApiKeyManager*: The user's API keys, with scopes, a secret shown once, and revoke (api tokens, personal access tokens, create api key)
- ui/blocks/DevLogin: One-click sign-in as a test user, for development builds only (seed users, switch test user, dev login, development login)
- ui/blocks/ImpersonationBanner: Notice while an administrator acts as another user, with Stop (impersonate, view as, support mode, act as user)
- ui/blocks/LoginForm: Sign-in card with password, OIDC or GitHub, and a second factor (sign in, two-factor, sso button, oidc login, login form)
- ui/session.ts*: Who is signed in, with login, logout, impersonation and the live pair (current user, who am i, sign out, identity change, dev login)

## Modules
- ui/changelog.ts: Parser for changelog files and the rule when to show the news (release notes, version history, parse changelog)
- ui/fit.ts: How many things of a row have room, measured, so the rest can stand behind a More (overflow, overflow menu, priority plus, more button)
- ui/focus.ts: Gives the keyboard focus a sensible place when the element that had it is gone (focus after delete, focus return, focus lost, focus restore)
- ui/format.ts: Dates, relative times, numbers, money and file sizes in the app's language (currency, percent, duration, bytes, intl, format date)
- ui/listbox.ts: Arrow keys, text match and marked words for a list under a text field (active option, filter options, highlight match, listbox keys)
- ui/modal.ts: How a modal dialog opens, stays and leaves, with focus, scrolling, busy and double clicks settled (modal behaviour, focus trap, scroll lock, escape, backdrop)
- ui/now.ts: The app's clock, so that relative and running times stay true, change together and rest when nobody looks (current time, relative time, timer, elapsed time, ticking)
- ui/place.ts: Puts a panel next to its trigger or at the pointer, keeps it on the screen and beside its anchor (anchored panel, positioning, flip, context menu position)
- ui/submit.ts: One call behind a form or a button, sent once, with every failure as a sentence where it belongs (submit form, form errors, validation, error message, retry)
- ui/theme.ts: Light, dark or the system's theme, remembered per user (dark mode, theme toggle, color scheme, light mode)
- ui/tokens.css: What each design token is for, what a look must set, and the shared movements and letters (colour, theme, spacing, font, radius, shadow, animation)

## Pages
- pages/Changelog: Release notes page with every version and what changed in it (version history, whats new page, changelog page, all changes)
- pages/Dashboard*: Start page with key figures, orders per day, newest orders and jobs (home page, overview, kpi tiles, recent activity, metrics)
- pages/DetailPage*: One record with its fields, state, related list and Delete (record page, customer page, inline edit, detail page)
- pages/Directory*: Records as cards, with tabs, search and pages (card grid, gallery, people list, contact cards, member list)
- pages/FigureDashboard*: Start page around one leading figure, without cards (headline figure, single metric, revenue page)
- pages/ListPage*: All records of one kind, with tabs, filters, bulk actions and a drawer (customers list, table page, overview page, export, list page)
- pages/LoginPage: Sign-in, signed-out and change-password screens (logout, session expired, authentication, login page)
- pages/MosaicDashboard*: Start page of unlike tiles on one grid, with one that leads (bento grid, operations overview, tiles of different sizes)
- pages/SettingsPage*: Settings in tabs, each card with its own Save, and a danger zone (preferences, profile page, notification settings)

## Patterns
- patterns/adding-the-in-app-agent.md: Giving an application its own agent, on the page and on the server (assistant, chatbot, guide mode, drive mode, in-app agent)
- patterns/building-a-form.md: Edit and create forms, their errors, and which control for which choice (validation, field errors, inline edit, edit form)
- patterns/building-a-list-page.md: A list page from top to bottom, with its data flow, states and deleting (search and filter, table of records, browse entities)
- patterns/building-a-settings-page.md: Settings as one small form per topic, each with its own Save (preferences, profile page, configuration page, account page)
- patterns/choosing-a-look.md: Which look for which product, and the pages and fonts that go with it (theme, brand, preset, visual style, different design)
- patterns/file-uploads-and-jobs.md: Uploads, background jobs and how both report back (import, export, attachments, upload a file, progress)
- patterns/login-and-session.md: Sign-in, sign-out, the route guard and impersonation, start to end (oidc, sso, two-factor, api keys, sign in, authentication)
- patterns/showing-a-change.md: What moves when something changes, for how long, and what never moves (animation, motion, transition, reduced motion, moving rows)
- patterns/showing-figures.md: Which figure answers which question, and where its numbers come from (kpi, which chart, pie chart, report page, figures on a page)
- patterns/showing-live-data.md: Loading, failed, empty and stale data, lists and running clocks (websocket, real-time, optimistic update, loader, presence)

## Not here, use this
- breadcrumb: one level up is the `back` of `PageHeader`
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
