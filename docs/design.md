# govengers/ui design decisions

Binding record of the decisions behind this repository, agreed in the grill rounds of
02.11.2026 (D1-D36) and taken while building the foundation (D37 onward). A change to one of
these is a new numbered decision below the old one, never an edit in place.

## What this is

govengers/ui is a browsable collection of Vue components, composed blocks and page recipes that a
coding agent copies into the next govengers application. It is not an npm package and never
will be: copying keeps every project free of breaking changes and free to adjust its copy locally.
The repository also carries the skills, playbooks and project templates that make a target
project keep one look across all its pages, and a demonstrator that shows every piece under
switchable style presets.

## Scope and shape

- **D1 Contract first, including quick projects.** A target project starts with a design
  contract (`DESIGN.md`) the way an earlier product started with the impeccable direction: direction and
  tokens first, every page against them. The contract is a file, not a ceremony: `ui-start --quick`
  writes it from defaults in one step (D19).
- **D2 Repository shape mirrors govengers/standards.** `README.md`, `AGENTS.md` (what an agent
  reads by task), `MANIFESTO.md` (principles), `ui/` (components and blocks), `pages/` (recipes),
  `patterns/` (intent guides), `skills/`, `templates/` (files that go into a target project),
  `demo/`, `docs/design.md` (this file). Public, Apache 2.0.
- **D3 Runtime dependencies allowed in copied code:** `vue`, `vue-router`, `vue-i18n`,
  `date-fns`, and the project's generated livewire client. Icons are inline SVG (D43). No form
  library, no component library, no CSS framework. A block solving a hard problem may bring one
  dependency of its own (the feedback screenshot block brings `html2canvas-pro`); the card names
  it.
- **D4 Four tiers.** `primitive` (props and emits only, no livewire), `layout` (shell, page,
  header, bars), `block` (composed and livewire-wired), `page` (a whole-page recipe composing
  blocks). Primitives stay dumb so the demo and the tests need no backend.
- **D5 Blocks reach livewire through props.** A block imports the runtime types from
  `@/api/runtime` and `@/api/vue` (where the generator writes) and receives the project's
  descriptor as a prop (`target`, `call`). A block copies verbatim; only the page names the
  descriptor. `@` resolves to `src` in every target (the Vite default).
- **D6 Tokens.** One `ui/tokens.css`: primitive scales feed semantic tokens (`--ui-bg`,
  `--ui-ink`, `--ui-accent`, `--ui-radius-*`, `--ui-space-*`, `--ui-font-*`, ...). Components use
  semantic tokens only. A preset is one CSS file that overrides tokens and nothing else; if a
  preset needs more, the token is added first. No namespaced root class.
- **D7 Three presets at launch:** `neutral` (default, system fonts), `paper` (warm, tight
  radius), `slate` (dark-first product tool). Fonts stay the system stack unless a project
  self-hosts one and overrides `--ui-font-sans`.
- **D8 Coverage target: the typical business application.** Settings, profiles, lists with the
  full filter kit, detail pages, edit forms, file upload, stepper, workflow, dashboard, login,
  admin. The UI of an earlier data-heavy admin console is the reference for what exists
  today; its facet filter (variant D of its filter designs) is the model for ours (D31).
- **D9 Native first, accessibility floor non-negotiable.** `<dialog>`, `popover`, `<details>`,
  native date and number inputs, CSS over JS. Every component has a visible focus ring, labelled
  controls, 44 px touch targets, measured 4.5:1 text contrast in every preset and both themes,
  and respects reduced motion. Ponytail never trims these.

## Navigation and copying

- **D10 One directory per component.** `ui/<Name>/<Name>.vue`, `<Name>.md` (the card: front
  matter with `tier`, `intent`, `uses`, `livewire`, `status`; body with contract, props, slots,
  events, variants, agent notes, gotchas) and `<Name>.demo.vue`. `scripts/index.ts` generates
  `INDEX.md` (the finder) from the cards; CI fails on drift. `patterns/` holds intent guides.
  Agents enter through `AGENTS.md`, then `INDEX.md`, then the card, then the code.
- **D11 Target layout and provenance.** Copies land in `src/ui/<Name>/`, blocks in
  `src/ui/blocks/<Name>/`, tokens and presets in `src/ui/`, pages in `src/pages/<Name>/`. The copy
  skill copies the `uses` closure, drops the card and the demo, and stamps every file with one
  header line `// govengers/ui <Name> @ <commit>`.
- **D12 Anti-creep in the target project.** Three templated mechanisms: `DESIGN.md` (preset,
  overrides, page recipes, the rules "a new page picks a recipe or gets a written exception here"
  and "no component outside `src/ui/`; copy from govengers/ui first, else write it there in the
  same style"), `ui-lint` (fails CI on hex colours, raw `px`, `font-family` or `<style>` outside
  `src/ui/`, pages without `Page` and `PageHeader`, pages without `data-page`, mutating buttons
  without `data-action`) and a `CLAUDE.md` section ("before any UI work read DESIGN.md and
  src/ui/INDEX.md").
- **D13 Five skills:** `ui-start`, `ui-copy`, `ui-page`, `ui-review`, `ui-maintain`. The first
  four are copied into the target's `.claude/skills/` by `ui-start`.

## Demonstrator and quality

- **D14 Demo.** `demo/` is a Vite + Vue app importing the collection by relative path. Routes
  per component, block and page recipe; top bar with preset, theme and density switches. Blocks
  run against an in-browser fake `LiveConnection` built on livewire's `FakeSocket` with seeded
  data; no Go backend. Deployed to GitHub Pages from `main`.
- **D15 Screenshots for agents.** Playwright renders every component, block and page in the
  default preset, light and dark, into `screenshots/`, committed so an agent can look before it
  copies. Regenerated by `ui-maintain`.
- **D16 Gates.** `vue-tsc`, index drift, screenshot presence, the contrast script (measures every
  declared text and surface pair per preset and theme), a Playwright axe pass on the demo. No
  per-component unit tests; `bun test` covers logic with branches (fake engine, ui-lint, index
  generator, contrast).
- **D17 Harvest, rewritten.** Seeded from an earlier Vue component library and an earlier
  product's `tokens.css`/`components.css` lessons; brand derivation, `@fontsource` presets and the
  vue-agent-fx wrappers are dropped. Everything is rewritten to D6 tokens and D3 dependencies.
- **D18 Stack default.** Once v0 exists, the frontend default for new projects becomes "Vue 3 +
  govengers/ui copies"; Quasar stays only for existing projects.

## Round 2

- **D19 Quick mode.** `ui-start --quick` writes a ten-line `DESIGN.md` from defaults (preset
  `neutral`, light and dark, shipped recipes, no overrides) and copies the shell. `--full` runs
  brief, direction and custom preset. A quick project upgrades by editing the same file.
- **D20 Date library: `date-fns` v4** (`@date-fns/tz` when zones matter). Components accept ISO
  strings or `Date`; display goes through `Intl` with the app locale, arithmetic through
  `date-fns`.
- **D21 i18n.** `vue-i18n`, one `messages.ts` per page folder (no shared locale file). Components
  carry their strings under `ui.*` in `ui/messages.ts` (`en`, `de`), copied along.
- **D22 AX principles** (agent experience over developer experience): explicit over magic (no
  auto-imports, no global registration, visible relative imports); one way per job; one screen
  per file (about 200 lines, else split) with the card next to it; grep-able names (no computed
  class names, no string-built keys); convention in files, not tooling; everything checkable by
  script wins over prose; native and standard before clever.
- **D23 The accessibility tree is the agent tree.** Every page root carries `data-page`, every
  actionable element `data-action`, every form field `name`. The spotlight, the visual driver and
  the tests resolve targets by these; `ui-lint` enforces them.
- **D24 One action vocabulary, three executors.** Blocks register
  `useAgentAction({ name, description, params, run })`; names equal the livewire call names. A
  build script emits `app-map.json` (routes with intent and params, actions per page, field
  names); the server hands it to the agent. Background mode reuses the livewire calls as aikido
  tools.
- **D25 Agent modes and pieces.** Modes `chat`, `guide` (spotlight, user acts), `drive` (agent
  acts visibly), `background` (server side). v0 ships `AgentDock` (panel on desktop, sheet on
  phone, mode switch, stop and take over), `Spotlight` (cutout, bubble, next and back) and
  `AgentCursor` (visible pointer performing registered actions at human pace; any user input
  interrupts).
- **D26 Chat over livewire.** A conversation is a livewire resource; streamed tokens arrive as
  pushes; sending and mode switches are calls; the backend runs aikido inside the app's Go
  server. One socket. The agent's client-side tools are `navigate`, `spotlight` and `drive`
  events the dock executes.
- **D27 Mutation safety in drive mode.** Navigation and filling run freely; the final submit of a
  mutating action pauses on the submit button until the user clicks or says go. `DESIGN.md` may
  whitelist actions for unattended submits.
- **D28 No hand-written tours.** Guide and drive plans are derived by the agent from
  `app-map.json` and page intents. A saved plan in the same format is the only static tour.
- **D29 Background results.** `govengers/jobs` on the server, one `JobProgress` block in the UI,
  and the convention that a job's result names a route the dock redirects to.
- **D30 Demo covers the agent.** A scripted fake agent with canned plans makes chat, guide and
  drive visible and screenshot-able without a model or backend.
- **D31 FacetFilter block.** Button, cascade menu with live counts that ignore the facet's own
  selection, one chip per field, optional panel for short enumerations; feature-identical to the
  admin console's variant D (D8) plus URL sync of clauses and search and a `not in` chip toggle. No operator
  builder in v0; time ranges are `RangePicker`, text is the search field.
- **D32 The `ListPage` recipe** is the admin console's full kit (D8) made generic: `PageHeader`, `CountedTabs`,
  toolbar (search, `FacetFilter`, `ColumnsPicker`), chip bar, `Table` (cards on phone), `BulkBar`,
  `RowMenu`, `DetailDrawer` with previous and next, `CreateDialog`. Per-entity parts live in one
  config file (`customers.list.ts`: columns, facets, tabs, row and bulk actions).
- **D33 Four things the admin console lacks, in v0:** `FileUpload`, `Stepper` (with "save then watch" as a step
  kind), `WorkflowStatus` (timeline plus allowed transitions as confirmed actions), `useLiveForm`
  (save sends only touched fields, a push refills only untouched ones).
- **D34 Other admin console pieces generalised:** `RangePicker`, `CountedTabs`, `ColumnsPicker`,
  `DetailDrawer`, `BulkBar`, the three shell banners, `WhatsNew`, status tiles, `format.ts`.
  `FeedbackButton` with screenshot is an optional block carrying `html2canvas-pro`.
- **D35 Theme.** `useTheme()`: `light | dark | auto`, `auto` default, persisted in
  `localStorage`, optionally mirrored to a user setting through a call the app passes in.
- **D36 Accent rule.** `--ui-accent` (buttons, links, state, focus) and `--ui-accent-soft`
  (chips, selected rows) only. No accent region fills, no gradient tokens; a preset that wants
  one writes the exception on its card.

## Foundation decisions (building, 02.11.2026)

- **D37 Themes through `light-dark()`.** Every colour token is declared once as
  `light-dark(light, dark)` under `color-scheme: light dark`; `<html data-theme="light|dark">`
  pins a theme, otherwise the system decides. No duplicated dark blocks, no theme engine.
- **D38 Density is an attribute.** `<html data-density="compact">` overrides the control and
  spacing tokens in `tokens.css`; components never branch on density.
- **D39 The repository mirrors the target.** `ui/` here is `src/ui/` there, `pages/` is
  `src/pages/`, so every relative import survives the copy untouched. Cards and demos sit next to
  the code and are not copied.
- **D40 Livewire runtime vendored for the demo.** `demo/src/api/runtime.ts` and `vue.ts` are
  byte copies of livewire v1.0.0 (plus a one-line header) so blocks type-check and run here
  against `@/api/*` exactly as in a target.
- **D41 Variants are attributes, parts are classes.** Root class `ui-<name>`, parts
  `ui-<name>__part`, variants and sizes as `data-variant`, `data-size`, states as `data-state`
  or native pseudo-classes. No class concatenation anywhere.
- **D42 Plain scoped CSS.** `<style scoped>` with `var(--ui-*)` only; no preprocessor, no CSS
  modules, no utility classes.
- **D43 Icons.** `ui/Icon/icons.ts` holds a curated Lucide subset as path data (ISC licence
  noted in the file); `Icon.vue` renders by name. Adding an icon is pasting one path.
- **D44 Component API conventions.** `modelValue` for v-model; `size` is `sm | md | lg`;
  `variant` names are per component and listed on the card; booleans default to false; strings
  the user sees are props with English defaults or `ui.*` keys; emits are typed; slots are named
  and listed on the card.
- **D45 Demo exceptions.** `import.meta.glob` is allowed in the demo only (to discover demos).
  Presets are switched by enabling one of three `<link>` elements, so the preset file is used
  exactly as a target uses it.
- **D46 Screenshots in CI by presence, not pixels.** CI checks that every card has its light and
  dark screenshot; pixel regeneration is local (`just screenshots`), because fonts differ across
  machines.
- **D47 One `ui-lint`, two modes.** `scripts/ui-lint.ts` is copied into a target as is (no
  template copy). The ban on `<style>` blocks outside `src/ui/` from D12 is its `--strict` mode;
  the default lets a page keep a grid-and-gap style block under the same token rules, because
  recipes composing blocks need that much CSS and utility classes are not an option (D42).
- **D48 Actions are declared in files, bound at runtime.** A page folder exports its actions
  from `actions.ts` (plain `AgentAction` objects: name = livewire call, description, params,
  page, mutating). `useAgentAction(action, run)` binds a handler while the page lives.
  `scripts/app-map.ts` (template) imports every `actions.ts` and the route meta and writes
  `src/app-map.json`; nothing is extracted from templates by regex. Drive plans are
  `DriveStep[]` targeting `data-action`, `name` or `data-page` (`ui/agent/types.ts`).
- **D49 Optional props are `x?: T | undefined`; attributes land on the control.** The
  repository compiles with `exactOptionalPropertyTypes`, so a page passing `string | undefined`
  (an error from `ApiError.fields`) needs the explicit union. Controls set `inheritAttrs: false`
  and bind the attributes to the native element, `class` and `style` to the wrapper, so
  `aria-label` and `data-action` reach the `<input>`. `ui-lint` and D42 agree on hairlines: 0,
  1px and 2px (also negative) are the only px values; every control is 44px on coarse pointers
  through the tokens, not per component.
- **D50 The fake engine is a demo server, not a livewire clone.** `demo/src/fake/` implements the
  frames the v1.0.0 runtime sends and expects (query, subscribe with snapshot then diff or
  replace pushes, calls with field errors, stored filters evicted as 404 `not_found`, presence,
  uploads reported as live `files` rows because `Client.upload` has no progress callback, jobs
  advancing on a timer; distinct reads cap at 1000 values and ignore paging; an upload ignores
  its abort signal once started). Facet counts come from a custom object read `customerFacets` (every
  value, own selection ignored) because livewire's `distinct` counts one field under the full
  filter; a block must work with both: per-facet `distinct` reads with the filter minus that
  facet's clauses against a real backend, a combined read when the app offers one. Known gaps:
  no batch, no history reads, no 4401, no reconnects, one acting user, `billing` always
  answers 403 to show the forbidden state.
- **D51 One Popover primitive.** `ui/Popover` owns anchored placement (below, above, else the
  roomier side with a scrolling cap), the toggle guard against the light-dismiss race, and
  per-frame following of its trigger. `Menu`, `FacetFilter`, `RangePicker` and `ColumnsPicker`
  build on it instead of each carrying the placement code; a placement fix lands once.
- **D52 Drive mode pauses by default.** A `click` step on a `{ action }` target pauses for the
  user unless the action is bound through `useAgentAction` and declared not mutating, or named in
  `unattended`. An unbound action is treated as mutating; the earlier rule (pause only when a
  bound action says `mutating`) let an unbound mutation run. On tablets and phones the shell
  collapses the dock to a strip while a plan runs (`AppShell dockCollapsed`, bound to
  `AgentDock`'s `running` event) so the plan can reach the page.
- **D53 ICM structure.** The repository follows the Interpretable Context Methodology used by
  an earlier operations repository: the root `CLAUDE.md` is the L0 routing table (task shape to
  workbook, plus the rules that hold everywhere); each `workbooks/<task>/CONTEXT.md` is the L1
  load and do-not-load table; each `stages/NN-<name>/CONTEXT.md` is an L2 Input, Process,
  Output, Completion contract under 80 lines; every workbook ends with the shared mandatory
  learn stage writing `journal/runs/`, and `groom` compiles the reports. Skills are thin entry
  points naming the workbook. Cards carry a `## Load` table (what to read to use or change the
  piece, what not to load) so a piece is navigated the same way.
- **D54 Laws of UX as the design floor.** `knowledge/laws-of-ux/` holds one note per law from
  lawsofux.com (Jon Yablonski), in our words with attribution, each mapped to the pieces,
  tokens and rules that embody it and to review questions. The `design-direction`,
  `build-page` and `review-ui` workbooks load the laws a recipe card names; a card's `laws`
  front matter lists them.
- **D55 Project-side workbooks live under `docs/ui/`.** `start-project` copies the project-side
  workbooks, the knowledge base and the run-report template into the target's `docs/ui/`, and
  the project's `CLAUDE.md` gets the matching L0 table (`templates/project/CLAUDE.md`), so a
  project's agent runs the same stages without reaching back into this repository.

## Session and starter (16.11.2026)

- **D56 One session module.** `ui/session.ts` (`createSession`) is the only code that changes who
  the app acts as: password login with the TOTP step, logout, dev login, impersonation start and
  stop, all against govengers/auth's routes as they are. It owns the livewire pair: every change
  ends the pair before the request that changes the cookie and builds the next pair from what
  `GET /auth/me` answers afterwards, also when the change failed; changes run one after the
  other (livewire D66, the `live.ts` of livewire's todo example made a module). The app builds
  the pair in `createPair(key, onUnauthorized)`, so the module stays free of URLs. The pair key
  carries the impersonator (`admin>target`), so starting or stopping an impersonation is a new
  pair. Logout follows the provider that made the session (the impersonator's while
  impersonating): a redirect provider (OIDC, GitHub) navigates to its `<prefix>/logout`, a dev
  login posts `/auth/dev/logout`, any other `POST /auth/password/logout`, which ends whatever
  session the request has. After a redirect logout nothing serves an identity until the page
  shows it lives on: a `pageshow` from the back/forward cache, or the next change the app asks for. govengers/auth also changes the identity without a 401 or 4401 (an
  impersonation past `MaximumDuration` ends in place; another tab signs in or out), so
  `check()` re-reads `/auth/me` on tab or window focus and every minute while impersonating,
  takes the fresh identity (roles, name) and builds a new pair only when the key changed. The anonymous pair's unauthorized callback is ignored.
  An unreadable `/auth/me` leaves the pair ended and retries with backoff (1 s to 30 s); a
  refused change keeps its own error. `login` answers auth's challenge name
  (`{ challenge?: 'totp' | 'totp_setup' }`) so a further challenge is a new value, not a
  pseudo error.
  `safeRedirect` applies govengers/auth's `return_to` rule on the client. The card has tier
  `block` and lives at `ui/session.md` like `theme`: a module with livewire wiring and no view.
- **D57 LoginForm follows govengers/auth.** The first field is `identifier` (user name or
  email, auth's login body), not `email`; "Remember me" is gone because auth has none (the
  session lives `MaximumAge` from the login); the `sso` slot is replaced by a `providers` prop
  rendered as buttons (one way per job) and `layout="sso"` puts them first with the password
  form behind a link; the code step can switch to a backup code (`backupCode: true`). Refusals
  carrying a known govengers/auth `code` show as `ui.*` sentences. The TOTP field takes 6 to 8
  digits (auth's `TOTP.Digits`). `LoginCredentials` changed
  shape: a copy made before keeps its own file; a re-copy needs the page's `login` updated.
- **D58 DevLogin is a function-prop block kept out of production by the bundler.** It takes
  `users` and `login` (the session's `devUsers`, `devLogin`), renders nothing when the server
  lists none (the session answers `[]` for a 404), and is imported behind
  `import.meta.env.DEV` so production builds drop its chunk. `GET /auth/dev/users` answers
  `{ users: [{ id, name, description }] }` (govengers/auth `devlogin`); the session unwraps
  `users` and refuses another body, so a mismatch shows as an error, not as an empty card.
  `LoginPage` has an `after` slot for it; `templates/project/LoginRoute.vue` fills it.
- **D59 ImpersonationBanner is a warning.** Acting as someone is deliberate, so the banner is
  `warning`, not the `danger` the login pattern named. The end time comes from the app
  (`impersonationEndsAt` on its own `/auth/me`, or `endsAt`): govengers/auth's
  `IdentityResponse` does not carry it. Read-only is the app's rule and only shown here. The
  countdown sits in an `aria-live="off"` span so it is not announced every second.
- **D60 ApiKeyManager over livewire.** Keys are a livewire resource plus two mutations the app
  declares; the block takes the descriptors (D5). The create mutation answers the row plus the
  secret and must not declare an `upserts` effect, or the runtime would put the secret into
  every live list until the next push. The secret lives only in the dialog's state and is
  forgotten on close, on a new connection (another identity) and when the connection ends; a
  create answering after
  either is dropped. A key must
  not manage keys; the card says to mount the operations behind a session-only check.
- **D61 The starter is checked by script.** `templates/project` gains `router.ts` (lazy
  components so `scripts/app-map.ts` can import the routes without a DOM; `public` meta; the
  sign-in guard), `session.ts`, `LoginRoute.vue`, `Home.vue` and `vite.config.ts` (proxy
  `^/api/` with `ws` and `^/auth/`, regex keys because plain keys are prefix matches that would
  catch SPA routes like `/api-keys`; `changeOrigin` off so the socket's Origin matches the Host
  the backend sees).
  `main.ts` resumes the session before installing the router, because installing it runs the
  first navigation. `App.vue` renders public routes without the shell. `start-project` copies
  `app-map.ts`; the `ui-screens` recipe is dropped instead of adding a Playwright dependency to
  every project (the verify stages screenshot with Playwright or the `run` skill).
  `scripts/template-check.ts` scaffolds the templates into a temporary target and runs vue-tsc,
  ui-lint and app-map there in CI (about 2 s), so a template cannot rot again.

## Product pieces (16.11.2026)

- **D62 Release notes come from the changelog files, shown once per user per minor line.** A
  project keeps `changelog/<major>.<minor>.md` (`# M.m - Title`, `## M.m.p - YYYY-MM-DD` per
  patch, groups `### Features | Fixes | Changes | Security`), parsed by the `ui/changelog.ts`
  module, which refuses anything else with `file:line` (a hyphen, en or em dash all count, so a
  file is never dropped over the dash). `parseChangelogs` collects errors instead of throwing,
  so a typo fails the project's test, not the running app. The pure `decideWhatsNew` shows the
  running minor line when the user last saw an older line and the line has a Features item; a
  first visit stores the line silently, a patch never shows, a dev build never shows. WhatsNew
  takes the parsed lines and `readSeen`/`writeSeen` callbacks (default localStorage, once per
  browser; a user setting makes it once per user) instead of slotted notes and a stored version,
  and belongs in the shell, so the Dashboard recipe no longer mounts it. The `Changelog` page
  recipe renders every line. Bullets are plain text: no markdown renderer for a list of
  one-liners.
- **D63 UpdateHint compares versions and never reloads by itself.** The bundle's version against
  the server's, from a value a live read pushes or a `check` function (a version endpoint or a
  read) run every 15 minutes while visible, on tab focus and on socket reconnect (a deploy
  restarts the server, so every client reconnects), at most once a minute (half the interval
  when shorter), and a trigger inside that gap runs once at its end. Any known version
  other than the bundle's counts, a rollback too; `dev` and friends never do. An info banner with
  Reload; a dismissed hint returns only for yet another version. Reloading on its own would drop
  what the user is typing; chunk-load failures stay the app's `vite:preloadError` handler.
- **D64 NotificationInbox: one list, an optional count read, optimistic marks.** The popover
  reads the newest `limit` rows through one `useLiveList` (no per-state lists, the runtime's
  optimistic upsert reaches every list of a target); the true unread total is a separate object
  read (`{ unread }`), else the bell counts the loaded rows and says `3+` when that is a lower
  bound. Mark read is the runtime's optimistic upsert; mark all marks the ids of the rows it showed
  (not a createdAt threshold: a row committed later may carry an older time), keeps them, takes
  them back on error, and forgets them when the connection changes. Mark all is disabled only
  when the count read or the complete list proves nothing is unread.
- **D65 FeedbackCapture sends exactly what it previews, redacted at entry, over REST.** A ring
  buffer (`installFeedbackBuffer`, 50 entries) wraps console error and warn, `fetch` (not-ok
  answers and network failures) and the uncaught error events, and redacts on entry: secret keys
  masked with their subtree at any depth (also inside text that is JSON, or JSON in JSON, which
  is parsed and redacted as a value), `key=value` with an object value's whole subtree, header
  lines to their end, bearer tokens, JWTs and URL user info scrubbed from text, a console line
  per argument and then as the whole printed line; the page URL keeps no query or fragment
  value, a failed request's URL keeps the values that name no secret except `code`, `key` and
  `state` (filters and pages are what a bug report needs). `push` redacts too. The dialog freezes buffer, environment
  and the optional screenshot (taken before the dialog shows) on open; `buildReport`
  deep-freezes the body the preview prints and Send posts. Unticking details removes them from
  both. Sent through `pair.client` (REST) because the socket is often what is broken. The
  screenshot is a hook given 3 s, so the block carries no dependency and a hanging hook cannot
  keep the dialog shut; D34's `html2canvas-pro` is the project's choice.

## Board, markdown and palette (16.11.2026)

- **D66 Markdown brings `marked` and `dompurify`.** The `Markdown` block is the second block with
  dependencies of its own (D3): `marked` renders GitHub-flavoured markdown through a dedicated
  synchronous instance, `dompurify` sanitises through a private instance (its hooks never touch
  another piece's purifier). Raw HTML in the source is shown as text, not sanitised HTML; links to
  another origin open with `noopener noreferrer nofollow`; images load only from relative,
  http(s), `blob:` and raster `data:image/` URLs. Without a working DOM the renderer escapes the
  text instead of returning unsanitised HTML. Sanitiser tests run on `jsdom` (dev dependency, the
  DOM DOMPurify supports); `happy-dom` let `javascript:` links through in the first run.
- **D67 A board is one live list.** `Board` subscribes the whole board with one `useLiveList`
  and groups and orders on the client. The runtime upserts an optimistic item into every live list
  of its resource regardless of filter (D36 of livewire), so per-column subscriptions would flash a
  moved card in every column. A move sends a numeric rank, the midpoint between the new
  neighbours (1024 past an end), plus the neighbours' ids; renumbering a crowded column is the
  server's job. One drag engine on pointer events serves mouse, pen and touch (touch from the grip
  only, so the board scrolls); the keyboard path lifts on the grip and the menu path ("Move to")
  needs no drag at all (D9).
- **D68 The palette searches with one-shot queries.** `CommandPalette` reads each search group
  with `connection.query`, not a subscription: results need not be live, and a subscription per
  keystroke would churn the server. Its quick actions are the bound agent actions without
  params (D24, D48), so the palette, the dock and the driver share one vocabulary.

- **D69 Mounted tests for what only shows mounted.** D16 kept component tests out; the first
  review of Board, Markdown and CommandPalette found focus loss, a lift without an end, a file
  drop left to the browser and a pick lost to a full storage, all invisible to model tests.
  `bun test` now preloads `scripts/test/setup.ts` (`bunfig.toml`): a jsdom document as the global
  DOM and a loader compiling `.vue` script and template (no styles). `scripts/test/mount.ts`
  mounts a piece with vue-i18n and a pair on a fake engine without latency. A piece gets a
  `<Name>.mounted.test.ts` when it has behaviour a user meets through events: focus, keyboard,
  events, storage, identity switches. Logic stays in model tests (D16); layout, scrolling and
  CSS states stay with local browser probes, out of CI. Budget: the whole suite under 2 s, no
  browser in CI, debounces driven by fake timers, never by waiting.
- **D70 Images in rendered markdown load from the page's own origin.** `createMarkdownRenderer`
  takes `imageHosts` (origins); other absolute image sources lose their `src`. Markdown written
  by another user or by an agent that read hostile content would otherwise make every reader's
  browser call a foreign host (tracking, exfiltration in the URL). Supersedes D66's
  "http(s) images".

- **D71 A board's lift aims between two cards.** A pointer or keyboard lift keeps the ids of the
  cards above and below its target, and the spot is computed from them on every render (`resolve`
  in `board.ts`; a neighbour gone falls back to the other, then to the index). A position number
  meant something else once another user's card arrived above it: the drop landed elsewhere or
  read as cancelled, and Vue moved the lifted element, which loses focus in Chrome and ended the
  keyboard lift. The hidden origin of a pointer drag sits where the list has the card, not at a
  remembered index. Amends D67.

- **D72 A lift not moved yet sits where the list has the card.** Until the first arrow key or
  pointer move, a lift's target is the card's own spot in the current list (`home` on `Lift`),
  not the cards around it at lift time. A card another user put between the card above and the
  lifted one would otherwise draw the lifted card above it and turn a put-back into a move.
  Amends D71.

## Sync with the libraries (16.11.2026)

- **D73 The runtime is vendored from a livewire commit until it is released.** `demo/src/api/`
  holds livewire `main` at 95e50bc (after v1.0.1, PR #13 merged, no tag yet), header naming the
  commit; the next tag replaces it byte for byte. Amends D40. With it the collection drops its
  workarounds: `useLiveList` keeps the rows and total of a changed query until the new first page
  and drops them on the connection's end (livewire D76, D83), so `SearchTable` and `Board` read
  `list.items` and `total` directly instead of holding the last rows per connection; the generic
  `ListQuery`, `FilterDocument`, `SearchableFilterDocument` come from `runtime.ts` (livewire D78),
  so `SearchTable`, `Board`, `NotificationInbox`, `CommandPalette`, `FacetFilter` and the demo's
  `api.ts` stop redeclaring them.
- **D74 The starter shell mounts the product pieces.** `templates/project/App.vue` mounts
  `WhatsNew`, `UpdateHint`, `NotificationInbox`, `FeedbackCapture`, `ImpersonationBanner` and
  `CommandPalette`, each as one marked block (import, state, tag) a project deletes when its
  server side is missing; `main.ts` installs the feedback buffer, `changelog.ts` and
  `changelog/0.1.md` feed WhatsNew. start-project stage 02 names what each needs from the
  backend and asks which to keep. `scripts/template-check.ts` stands the generated `api.ts` in
  with `scripts/fixtures/api.ts` (the declarations the shell names, excluded from the root
  type-check because its `./runtime` exists only in the target) and parses the starter
  changelog. Removal is a deletion, not a configuration flag: one way per job (P2).
- **D75 JobProgress shows govengers/jobs' job view.** `JobLike` is the part of
  `postgresadapter.View` the block reads: status `cancelled` added, `progress` nullable (an
  indeterminate bar until the first report, never 0 %), `progressMessage`, `result`, `error`,
  `errorClass` (a sentence for `permanent` and `lease_expired`), `cancelRequested` (badge
  "Cancelling"). Cancel and Retry are bound to the mutations `livewireadapter` declares
  (`cancelJob`, `retryJob`, props, `data-action` = their names), shown only when the page passes
  them and the status allows (cancel while queued or running without a pending cancel, retry
  when dead). The result comes from the item read, as the list leaves it out: a list row that
  succeeded without one reads its item once (a finished job does not change), and a page's
  `resultRoute(result, job)` turns it into the "Open result" link; a `result` slot shows a
  summary. The view has no `resultRoute` field, so D29's row field is gone. The fake engine's
  jobs follow the view (list items without result, cancel and retry with govengers/jobs' 409s).
- **D76 FileUpload counts the bytes it sends.** `Client.upload`'s `onProgress` (livewire D79)
  drives the bar; it stays indeterminate where the runtime cannot report (bun, `credentials:
  'omit'`, an application fetch such as the demo's). Server rows no longer carry progress. A
  server pushes the file's row before its answer arrives, so until the answer a row that joined
  the list after the upload started, with the file's name and size, hides behind the upload; the
  answer's id then hands over to the row. The fake engine inserts the row at the end of the body
  and scans it afterwards (`scanning`, then `ready`).
- **D77 LoginPage's `change` is optional.** Without it there is no change-password screen
  (`state="changePassword"` shows the sign-in) and the starter router passes none, because
  govengers/auth has no change-password route; `LoginRoute.vue` binds `loginProps` whole, so a
  project that adds `change` there gets the screen.
- **D78 The impersonation end comes from govengers/auth.** auth D70 answers
  `impersonationEndsAt` on `/auth/me` while impersonating; `SessionIdentity` documents it and the
  banner counts down without app code. `endsAt` stays as an override for older auth releases. An
  unreadable end is no countdown, not an ended impersonation. Amends D59.
- **D79 Mounted tests have a router and cover the page recipes.** `scripts/test/mount.ts`
  installs a memory router (links render, navigation goes nowhere) and `setup.ts` exposes jsdom's
  `history`; `bun test` runs `pages` too, so recipes get mounted tests like blocks (amends D69).
- **D80 JobProgress takes the generated job view, per run and per job.** `JobLike.status` and
  `errorClass` are `string`: livewire generates a named Go string type as `string` unless the
  application lists it as an enum, so a union would reject the default client; an unknown status
  shows as it is in a neutral badge. `done` fires once per run, not per id: a job seen unfinished
  again (Retry) reports its next end. A refused Cancel or Retry belongs to its job id and
  connection. A list row's result read lost with the socket runs again once the socket is open; a
  refusal stays final. A refused changed query in SearchTable and Board keeps the rows of the
  query before under the banner (livewire D76); the cards say so. The starter mounts after
  `router.isReady()`, so the first render knows the route's `meta.public`. Amends D74, D75.
- **D81 A lost result read is shown, and the starter mounts on a failed first navigation.** A
  JobProgress list row whose result read was lost with the socket says so with Retry
  (`data-action="retryResult"`, in the actions row: the inline alert clips its overflow) besides
  reading again once the socket is open: a page without a
  live read leaves the socket idle after the drop, so it never opens by itself, and a retry on
  its own timer would loop while the network is down. A status is looked up in the block's own
  badges only (`Object.hasOwn`), so `constructor` shows as it is. The starter's
  `router.isReady()` failure (a route chunk lost after a deploy, a guard answering `false`) is
  logged and the shell mounts anyway, so UpdateHint and the nav stay. Amends D80.

## Neutral examples (16.11.2026)

- **D82 The collection names no private project.** The repository is public, so cards, comments,
  decisions, knowledge notes, workbooks and demo data describe where a design came from in
  neutral words ("an earlier data-heavy admin console", "an earlier product") or cite a decision
  number instead of naming the project, its owner or its customer. Demo data uses invented
  companies and common cities; the screenshots of the demos whose data changed were rendered
  again. This is the one exception to "decisions are never edited": the wording of D1, D8, D17,
  D31 to D34 and D53 was changed in place, their content and reasoning were not.
- **D83 The runtime is vendored from livewire main at e8a0e0b.** It adds `isNotReplayable` (the
  409 answering the repeat of a call whose answer showed a secret once, livewire D91) and the
  `omit` member of an `Effect` (an optimistic upsert leaves out a target's detail-only fields, as
  the list's rows do, livewire D93). `vue.ts` is unchanged apart from its header. Still no tag,
  so D73's rule holds: the next tag replaces both files byte for byte. Amends D73.

## UX hardening (18.11.2026)

- **D84 The touch floor holds for every size and every density.** Under `(pointer: coarse)` the
  three control heights are `max(<the density's value>, var(--ui-touch-min))`, declared after the
  compact block for both densities, so `size="sm"` and compact controls reach 44 px too (WCAG 2.2
  SC 2.5.5). D9 and D49 promised it; the old block set `sm` to 36 px and lost to the compact
  selector. A preset does not set the control heights: one that did would undercut this block
  (none does). The text of Input, Select and Textarea is at least `--ui-field-text-min` (0 on fine
  pointers, 1rem on coarse ones), because phone browsers zoom the page when a focused field's text
  is smaller than 16 px. `scripts/tokens.test.ts` resolves the tokens for both pointers and both
  densities. Amends D38, D49.
- **D85 A line is measured against every ground it sits on.** `--ui-border-strong` reaches 3:1
  (WCAG 2.2 SC 1.4.11) on `--ui-bg`, `--ui-surface` and `--ui-surface-2` in every preset and
  theme; four values moved. `just contrast` also scans the style blocks of `ui/` and `pages/`,
  the demos excepted, and fails on a rule that sets `color` and `background` to a token pair
  nobody declared. It sees pairs inside one rule only; `exemptPairs` names what is left out and
  why. Amends D16.
- **D86 Token housekeeping.** `--ui-duration-slow` is removed: no piece, page or template ever
  read it; a project that reads it in its own styles declares it in its preset. New tokens:
  `--ui-loading-delay`, `--ui-sticky-top`, `--ui-measure`, `--ui-tooltip-w`,
  `--ui-field-text-min`. The typography, shape, elevation and motion blocks say in a comment what
  each step is for; ink tokens stay solid colours because the contrast script can measure nothing
  else (P7). Paper's shadows fall straight down like the other presets'. Headings wrap balanced.
  Amends D6.
- **D87 Local browser probes are scripts.** `scripts/touch-probe.ts` (`just touch-probe`) opens
  every demo in a touch context, in both densities, and lists every control under 44 by 44 CSS
  px. A control placed off the page, cut off by an ancestor's hidden overflow or visually hidden
  is not a target; an input counts with its label's box, nothing else inside a label does. Two
  lists in the script keep it honest: `exempt` names the exceptions of WCAG 2.2 SC 2.5.5 (links in
  a sentence) and boxes that take no pointer action (a disabled task box), `known` names the
  targets that were too small when the probe was written and are not fixed yet, each with its
  measured width and height. The probe fails on anything else, on a known target that measures
  smaller than its record on a side under 44 px, and, over every demo, on an entry that matches
  nothing, so it catches a regression without hiding a debt and no waiver outlives its target.
  The records hold for the system font of the machine that measured them; on another operating
  system or font they are measured again, never lowered to make a run pass. It runs locally like
  the screenshots, never in CI (D46, D69). Amends D69.
- **D88 The bulk bar and the row menu are parts, not pieces.** The bar lives in `Table.vue`
  (`ui-table__bulk`: count, Clear, the `bulk` slot); the row menu is `Menu` through
  SearchTable's `rowActions`. D32 and D34 name them as pieces. Amends D32, D34.
- **D89 Five more mechanical rules.** `UL-004` colour function literals, `UL-005` literal font
  sizes, `UL-006` bare `vh`, `UL-007` `:hover` outside `@media (hover: hover)`, `UL-013` an
  icon-only Button without `label`. A touch screen keeps `:hover` on the last element tapped
  (MDN, `hover` media feature), so hover rules live inside the media query; `100vh` is taller
  than the visible area while a phone's browser bar shows (CSS Values and Units Level 4, large and
  dynamic viewport units), so heights use `dvh`. The rules read no comments and no quoted
  strings: a size or a colour in prose is not a value. A target project gets the rules with its
  next copy of `ui-lint.ts`. Amends D12, D47.
- **D90 Tooltip is the one hint on hover and focus.** `ui/Tooltip` shows one plain sentence: after
  `tooltipDelay` on a hovering mouse or pen, at once on keyboard focus. Shown by focus it stays
  until blur or Escape; shown by hover it stays while the pointer is on the trigger or the panel,
  the gap between them counting as the panel, and leaves `tooltipGrace` after the pointer left both;
  any press on the trigger, by pointer or by key, hides it (WCAG 2.2 SC 1.4.13, APG Tooltip
  pattern). Nothing shows while the trigger's own menu or popover is open (`aria-haspopup` with
  `aria-expanded="true"`). Escape cancels the key's default, so a modal dialog or a popover under
  the tooltip stays for the next Escape. The focus a modal dialog moves to its first control while
  it opens shows nothing, so a dialog opened by keyboard closes with one Escape. It is
  `popover="manual"`: `hint` is not widely available and `auto` would close an open menu. Two forms:
  around one element, or as a child of its trigger. Touch shows nothing, so a tooltip never carries
  what the user needs. The placement code is `ui/Popover/place.ts`, shared with Popover; it looks
  through a `display: contents` anchor, and `end` takes the inline start where only that has room.
  The native `title` attribute is not used for names. Amends D51.
- **D91 A loading Button keeps its focus.** `loading` sets `aria-busy` and `aria-disabled` and
  swallows every press on the Button, so a second press, a held key, a middle or modified click on a
  link and the form's implicit submit (a click on its first submit button) do nothing. Native
  `disabled` is for `disabled` only and gives way while `loading` is set; a Button that turns
  disabled while it has the focus (a load that ends with `disabled` set) is held: `aria-disabled`,
  the disabled look and the guard, until the focus leaves, then natively disabled; its focus ring
  stays at full strength, because the fill, border and content dim instead of the element. HTML's
  focus fixup moves the focus to the body when the focused control becomes disabled, and the
  Authoring Practices advise keeping some disabled controls focusable so users can find them (APG,
  "Focusability of disabled controls"). Script can still get past the guard (two `click()` calls in
  one task, a click that is not cancelable, `requestSubmit()`), so a handler that must not run twice
  checks its own busy flag. After `--ui-loading-delay` the spinner shows and the content turns
  invisible by opacity, which forced colours keep, so the width does not change and a fast answer
  shows nothing. An icon-only Button shows its `label` through Tooltip. Amends D44.
- **D92 Phone navigation reaches everything.** Under 48rem, with more than five items or a
  `navFooter`, the bar shows the first four items and a More tab that opens a Sheet with the rest
  and the footer (WCAG 2.2 SC 1.4.10: no content or function is lost when the layout reflows). The
  tabs share the bar equally and a long or enlarged label ends in an ellipsis, so More never leaves
  the screen. More is marked when the current page sits behind it; any navigation closes the sheet
  and focus returns to More. A double tap or a held Enter on More acts once: the rest of the press
  that opened the sheet (the second click, the key's repeats) does nothing in it, and the first
  click or key that is not part of that press ends the guard; of the keys coming up only Enter does.
  A second tap counts as part of that press where the browser counts taps in the click's `detail`
  (Chrome does; a phone's Safari is not verified). Crossing 48rem closes the sheet and a Popover or
  Dialog open in the footer; the footer is one node that moves between the nav and the sheet,
  keeping what is typed in it, and focus on something the crossing hides goes to More on phones,
  else to the current link, else the first. The skip link and the nav's name are `ui.*` keys (D44).
  The shell sets `--ui-sticky-top` to the top bar's height; a scroll box that is not the page sets
  it again (the nav and the dock `0px`, a padded box minus its top padding: the bodies of Dialog and
  Sheet). On phones the bar is `--ui-tabbar-h` high plus the bottom safe-area inset it pads under
  its tabs, and the shell sets `--ui-sticky-bottom` to that on the root (not with `bare`, not
  without a tab), so a sticky ActionBar and the collapsed dock strip stand on the bar instead of
  covering it, and the scroll padding of the box a sticky ActionBar sticks in (the page, a Dialog's
  or Sheet's body) keeps a field the browser, a script or Tab focuses clear of it (WCAG 2.2 SC
  2.4.11). The rail hides label and count from the screen only, shows the name through Tooltip and
  keeps its links 44 px wide on touch; the phone bar hides the count the same way. Ghost Buttons in
  the `actions` slot read `--ui-on-chrome` through `--ui-ink-2`, the token their resting colour
  reads, so the rule does not depend on Button's selectors (D102 replaces this); a focus ring on the
  top bar is `--ui-on-chrome`, on the current phone tab `--ui-on-accent-soft`. The title gives way
  to a crowded `actions` slot with an ellipsis.
- **D93 How long a toast stays.** `duration ?? (action || variant === 'danger' ? Infinity : 5000)`:
  an error or a toast with a follow-up stays until closed (WCAG 2.2 SC 2.2.1), anything else five
  seconds, any number overrides. Each live region shows its first three: three toasts that stay hold
  the queue of their region, which is intended, and an error never waits behind follow-ups, because
  errors have their own region. A toast fades out in `--ui-duration-fast` and is inert while it
  fades; it leaves the flow at once, held where it stood, and the others slide into its place.
  Closing the toast that holds focus by keyboard moves focus to the next toast itself, else back to
  where it came from; an Enter held through the close repeats nothing, because repeats are dropped
  until the key comes up or another key is pressed. A pointer close only gives focus back, without
  scrolling the page. Hovering pauses the countdown only where the pointer can hover (`(hover:
  hover)`): a touch screen keeps `:hover` on the last element tapped.
- **D94 Dialog enters and leaves like Sheet.** Opacity and a small translate on the panel, a fading
  backdrop, `@starting-style` and `allow-discrete` for `display` and `overlay`; not for `inline`.
  The exit runs only where `@supports (overlay: auto)` holds; elsewhere the dialog closes at once,
  because without `overlay` it would leave the top layer and fade at its place in the page. Under
  reduced motion `base.css` cuts the panel's transition and a rule in `Dialog.vue` the backdrop's,
  which `base.css` does not reach. Where `@starting-style` is missing the dialog appears as before.
  The panel shows for `--ui-duration` after it closed, so a caller keeps what it shows until the
  next open and does not reset it at close; a value that must not outlive the dialog, such as a
  secret, is still cleared at close, only the view around it is kept.
- **D95 Native validity shows once the user has changed a field; radios are RadioGroup.** Input,
  Select, Textarea and RadioGroup paint the invalid border on `:user-invalid` beside the `error`
  from the server: after the user changed a field and left it, or tried to submit, never on a fresh
  form or after a bare focus and blur (measured in Chromium). The Field's error starts with an alert
  icon, so it is not told by colour alone (WCAG 2.2 SC 1.4.1). `ui/RadioGroup` is the one radio
  piece: native inputs under one name inside `Field group`, which passes its `required` to every
  radio, a default selection always; the arrow keys and Tab are the browser's (APG, Radio Group
  pattern). A typed-name confirm keeps its Delete enabled, takes Enter in the name as the click, and
  refuses with a field error and the focus back in the field.
- **D96 A form's submit is never disabled, and edits are not lost silently.** Stepper's Continue
  stays enabled. A field with a native constraint is refused by the browser, which focuses it and
  says why; a step that only `canContinue` refuses emits `blocked`, the page shows why next to the
  field, and the frame focuses the first field marked invalid. `useLiveForm` registers
  `useLeaveGuard`, which asks before a navigation to another path or a page unload while the form is
  dirty; the guard lives as long as the form state, not as long as the card that shows it.
  `leaveGuard: false` turns it off for a form whose edits may be dropped and for a form that saves
  on change. A leave the app forces is never cancellable half way: a page that discarded the record
  (delete, archive) resets the form first, and an action that ends something and then leaves (a
  logout) navigates first. An error is about the value the server refused: it clears once the user
  leaves the field with another value (`settle`, which waits until no pointer is down, so the line
  going away never moves a button from under a press; a press ends with its release, its cancel, a
  context menu or the window's blur) and once a push changes an untouched field. Amends D33.
- **D97 Placeholders wait and match what comes.** Skeleton shows after `--ui-loading-delay`, with
  its box held from the start; the delay holds under reduced motion, which shortens durations only.
  Table's loading rows are Skeleton, as many as `loadingRows`, which SearchTable sets to its page
  size; the rows, their row lines and card frames wait for the same delay, so a fast read shows the
  header over an empty box, or empty space in card mode, never ruled empty rows or blank cards. A
  placeholder row has the cells of a data row, the select cell 44 px and the actions cell a
  control's height, so it is as tall as a data row of plain text and a few pixels shorter than one
  with a taller custom cell. A sticky table header sits at `--ui-sticky-top`. When the Table turns
  into cards, its header is hidden from assistive technology too, because each cell names its column
  and the header's controls would be invisible tab stops; SearchTable shows Select all, a sort
  select and a direction button instead, and a Table without it gets them from its page (Table
  exposes `toggleAll`, `allChosen`, `someChosen`).
- **D98 The dock follows the stream only from the bottom, and an answer can be stopped.** AgentDock
  scrolls to the newest text only while the reader is within about one line of the bottom, else it
  offers "Jump to latest" over the log's bottom edge, which scrolls down and puts focus on the log;
  any scroll up by the reader stops the following at once, a change of the log's size (the dock, the
  window, a draft over several lines) keeps a following reader at the bottom and leaves a reader who
  scrolled up where they are, and a message the user sends always scrolls. The log is named
  `ui.conversation`, apart from the dock's region around it. With a `cancel` call the send button is
  Stop while the agent answers (it is thinking, or its newest message has `streaming: true`), and
  the form and Enter send nothing until the answer ended; the draft stays. When the answer ends,
  focus that would drop to the page goes to the composer, and for 500 ms a press on the button sends
  nothing, so a double click on Stop never sends the draft. After a cancel the server ends the
  answer (clears `streaming`, or adds an agent message), else Stop stays. Amends D25.
- **D99 A failed upload can be retried.** FileUpload keeps the `File` of an upload until it is in or
  refused and offers Retry on a failed row, from byte 0, unless the server refused the file with
  field errors (`retryable`). Every try of one upload sends the same Idempotency-Key, so a file
  whose answer was lost is not stored twice. A retry counts like a new pick: without room it is
  refused with `ui.tooManyFiles` and the row stays failed. A retried replacement still replaces: the
  old file goes only once the new one is in. Retry leaves focus on the file's row. This page's
  uploads stay on top in pick order while the piece is mounted, each in its place, also when the
  server's row takes the upload's place, so neither the focus nor the pointer loses its row; the
  other rows follow in the server's order, which a reload applies to all. The row shows the
  percentage while the runtime reports one. Amends D76.
- **D100 The starter restores scroll and shows the palette.** `router.ts` returns to the saved
  position once the page is tall enough to hold it (live rows arrive after the navigation; it waits
  at most 1 s, and a newer navigation or a reader who scrolled meanwhile ends the wait without a
  scroll), to a hash below the top bar, stays where it is when only the query changed (filters,
  tabs, a page number), else goes to the top. The shell has a visible Search button for the palette
  with its shortcut (`aria-keyshortcuts`, a `<kbd>` hint where a keyboard is likely, Control named
  by `ui.keyCtrl`, the command sign on Apple platforms); on a phone it and the other top-bar buttons
  show their icon alone, the word dropped from the slot and `label` naming the icon, so the top bar
  keeps room for its title. Sign out has one state in `router.ts` (`signOutState`: idle, asking,
  ending, slow) that the guard and the shell read. It goes to the signed-out route first, so the
  leave guards and every `beforeEach` decide: only their refusal keeps the session and the user's
  edits. Once they let the user go, the route's `beforeEnter` sends the logout request before that
  screen has loaded, so a `beforeResolve` refusal comes too late (a guard that asks the user belongs
  in `beforeEach` or a component's leave guard), and while a sign-out asks, any navigation to that
  route that gets through starts it; a guard must answer every question it asks, since one left open
  keeps the sign-out asking (Sign out does nothing) until a reload. Any other end of that navigation
  (a lost chunk, a throwing guard, a link or Back) still ends the session. While the request is out
  the shell shows "Signing out" in place of any page; when the sign-out has not ended after 10 s,
  whatever it waits on (the request, the screen's chunk), with the sentence that the user may still
  be signed in and a Reload; "signed out" shows only once nobody is signed in and no sign-out runs.
  A refusal (a logout that throws counts as one) takes the user back to the page, signed in, with a
  toast and Retry; the page is mounted afresh, so its local state is gone. Once nobody is signed in,
  a page reached meanwhile gives way to a full load of the signed-out screen (a redirect provider's
  logout leaves the page itself). The signed-out screen with somebody signed in and no sign-out
  running (a deep link, another tab signed in) goes home. Two clicks send one request. The words are
  `ui.*` keys (`ui.signOut`, `ui.signingOut`, `ui.signOutSlow`, `ui.signOutFailed`); `logout` takes
  the shell's `t`. Amends D61, D74.
- **D101 An empty state speaks only for the query it read.** SearchTable's `empty` slot gets
  `stale`, true while the rows and total on screen are not known to be the current query's (a
  changed filter, search, sort or page whose first page has not arrived, or a socket that is not
  open; livewire D76). A page that tells a first run from a filtered list decides only when `stale`
  is false and the total of the current query is 0, and keeps the case it showed while the list is
  stale: right after Clear filters the old total is still 0, and a first run shown then would offer
  a create action while records exist. SearchTable also exposes `clearSearch()`, so a page's Clear
  filters drops a text still in the search debounce, and in offset mode a page whose rows all left
  (deletes, live changes) steps back to the last page instead of standing empty past it, showing
  placeholders, not an empty state, until that page arrives; a page that has rows never steps back,
  since a total under a count cap is a lower bound. Amends D32.
- **D102 Button offers `--ui-button-ghost-ink`.** The ghost variant's text at rest reads
  `var(--ui-button-ghost-ink, var(--ui-ink-2))`, the first custom property a piece offers to its
  surroundings, named in a table on its card. AppShell sets it to `--ui-on-chrome` on the `actions`
  slot and to `initial` inside a popover or a dialog there, which sit on a surface; hover keeps
  `--ui-ink` on `--ui-surface-2`. Before, the shell redefined `--ui-ink-2` inside such a Button,
  which reached everything in it: a neutral Badge in a top-bar ghost Button measured 1.02 to 1.11:1
  in light themes, now 7.41 to 10.08:1 in every preset and theme, while the Button's own colours at
  rest and hovered did not change. Amends D92.
- **D103 The two-second budget is the edit loop's.** `just test` runs the suite in four workers,
  each one process with the harness's reset after every test (`bun test --parallel=4 --no-isolate`):
  665 tests in 1.37 to 1.49 s (19.11.2026). `just ci` runs the tests as the remote CI does, in one
  process in fixed order: 3.69 to 3.75 s, about half of it waiting on 0 ms timers that the fake
  engine and `settle()` chain, which Bun runs after about a millisecond. That run, with the merge
  step's ten random-order runs, is the check that no test depends on another file; its time is
  stated, not budgeted. No test was removed or shortened for the budget. `just test` needs `bun test
  --parallel` (Bun 1.4.4 or later; older releases were not tried). Amends D69.
- **D104 Button has a pressed state.** `:active` paints one step past hover through
  `--ui-accent-active`, `--ui-danger-active` and `--ui-surface-3`: the hover colour, or
  `--ui-surface-2`, with 15 and 8 percent of `--ui-ink` mixed in by `color-mix(in srgb, ...)`, so
  presets need no edit; `scripts/contrast.ts` resolves that form and measures the text on them (5.94
  to 13.74:1). The step past hover is 1.04 to 1.27:1; the smallest, paper light's primary, comes from
  a hover colour near the ink already, and from rest, as on a touch screen, it is clear. Secondary
  and ghost set `--ui-ink` with the ground, because a ghost Button whose ink comes from its
  surroundings (the top bar, D102) gets no hover rule before a press on a touch screen. A secondary
  Button's `--ui-border-strong` stands 2.46 to 2.75:1 on its own pressed ground, under D85's 3:1,
  while it keeps 3:1 against the page outside; a press lasts as long as the finger, so the pair is
  exempt with that reason instead of darkened. Colour only: no scaling, no shadow, nothing moves. The
  press shows in its first frame and eases back on release (the top bar's ghost Buttons change
  without a fade, AppShell's card); a fade into it would show the top bar's dark ink on the chrome
  for a frame. Disabled, loading and held Buttons (anything `aria-disabled`) show no press. Space
  held shows it; Enter clicks on its key down and shows nothing (Chromium sets `:active` for Space
  only). Forced colours keep the system's colours and show no press. Why: a press with no feedback
  within about 100 ms gets repeated (NN/g, response time limits).


- **D106 The Tooltip inverts the page.** Its panel paints `--ui-ink` with `--ui-surface` text
  (11.89 to 18.08:1) in both themes. A tooltip mostly sits on a Card, a Dialog or a Table: on their
  surface ground it read as part of what it covers (1.00:1 against a card, its border 1.05 to
  1.71:1 against its surroundings, its shadow lost in dark themes). Inverted it stands 11.9 to
  19.1:1 off a card or the page, and since it holds one plain sentence (D90), the one pair
  `{ --ui-surface, --ui-ink }` covers it. Its border is the page's surface colour: where the panel
  meets the top bar's chrome, which equals the ink in light themes, that border is its edge (17.72,
  8.00 and 19.56:1 in neutral, paper and slate light, was 1.00, 1.74 and 1.08); on a card or the
  page it disappears, and forced colours draw it as a line (21:1). Amends D90.

- **D107 A page header holds its title's line while the record loads.** PageHeader gets `loading`:
  a Skeleton bar stands where the title will be (the heading reads `ui.loading` for assistive
  technology) and, unless the subtitle is given, where the subtitle will be; the header says
  `aria-busy`. Before, a detail page showed a placeholder name ("Customer") that the record's name
  replaced a moment later, and a subtitle that depended on the record popped in and pushed the
  page down. The bar lies absolutely across a no-break space in an inline-block, so it is exactly
  one line box: a Skeleton as content is 1.5em tall and moves the header when the text replaces it.
  Measured in a project's document pages with the socket held back 1.5 s, together with skeletons
  in the page bodies: the cumulative layout shift of the editor went from 0.32 to 0. A title that
  wraps on a phone still moves the header; its length is unknown before the data (D97).

- **D108 The pause is decided by the element that gets the click.** The cursor reads the control it
  is about to click, not the form of the plan's target: inside a `data-action` D52's rule applies to
  that action's name; a control without one that submits a form pauses, and `unattended` cannot lift
  that, since there is no name to list; any other click runs. Before, only a `{ action }` target was
  checked, so `{ selector: '[data-action=deleteCustomer]' }` clicked without a pause and D27's
  promise hung on how a model, which may have read hostile content, named its target. A `click` or
  `fill` on anything inside `data-agent-ui` fails the plan: a plan can neither send in the user's
  name nor press Go or an approval; it may still point there. Not covered: a mutating control with
  no `data-action` that is no submit, which nothing on the page tells apart. Amends D52.

- **D109 The dock shows markdown, says why a run failed, and speaks once.** Agent text renders through
  `MarkdownView` (D66, D70), so every copy of the dock brings `marked` and `dompurify`; a user's text
  stays as typed. A plain press on a same-origin link emits `navigate`, so an answer cites a record as
  an ordinary link to its page; presses with a modifier, foreign, `download` and `/api/` links stay the
  browser's. A link in a bubble keeps the bubble's ink and its underline: the accent misses 4.5:1
  there (TODO.md, 4.05:1 in neutral dark). An answer that streams without a word yet shows the
  Thinking line and no bubble. A message with an `error` shows it under what was written and, with a
  `retry` call, a Retry on the newest message that sends the message's id; it never sends the
  question again, which would add a second user turn. The log is `aria-live="off"`, one hidden polite
  region says Thinking and then the finished answer as rendered text, once; the history is never
  said. Before, the log was a live region whose text grew with every push. Whether VoiceOver and NVDA
  read it as meant is not verified. Amends D25, D98.

- **D110 The agent's work and a plan's steps read as one list of sentences.** `stepsOf` gives the dock
  the steps of a message, each a sentence with a status (waiting, running, done, failed, declined) and
  a short detail; the server writes them, never tool names or arguments. It is an accessor like
  `planOf`, not a field of `ChatMessage`: an app's message type may have its own `steps`. They stand
  in a closed `<details>` above the answer whose line names the running step, in place of Thinking, so
  one status shows; it opens by itself when a step fails, unless the user pressed it. A plan shows its
  goal and its spoken steps the same way before "Do it", which until now took the pointer without a
  word about what would happen, and the cursor's progress marks them. The announcer (D109) says each
  new running step. No timers and no argument panels. Amends D25, D109.

- **D111 A write the agent waits for is approved in the thread, by its exact values.** `approvalOf` gives
  the dock the writes of a message (an imperative title, label and value pairs, `danger`), and one
  `decide` call with the message's id and `{ confirm }` answers all of them. The card shows every value,
  wrapped and never as JSON; nothing is folded away while it waits. No optimistic change: the push moves
  the status, and until then the pressed button stays busy. It takes no focus when it appears, has no
  keyboard shortcut, no countdown and no "always allow"; after a press the focus goes to the line that
  says the decision. Approve carries the call's name as `data-action`, Decline none, so the name points
  at one control, and a drive plan can press neither (D108). The server stores the calls, ends the run
  and runs the stored values once on approval. Whether a project's agent waits for approval is the
  project's decision; the pattern recommends it, with the unattended list of `DESIGN.md` (D27) as the
  exception. Before, drive mode paused on every mutating button while the same write asked for in chat
  had nowhere to ask. Amends D26.

- **D112 An empty thread says what the agent is for.** A dock whose thread is read and empty shows one
  line (`ui.agentEmpty`: ask, or let me show you where things are) and up to three `suggestions` of the
  page as wrapping secondary Buttons; it was blank, and nothing said that the agent can point at
  controls. A press sends the question at once in the current mode, so a suggestion is never a wish that
  changes data; the draft stays and the focus goes to the composer, since the button goes with the
  empty thread. While the thread loads or could not be read none of it shows. No heading, no icons.

- **D113 A list driven from a text field shares one module, and its listbox owns options only.**
  `ui/listbox.ts` holds the keys (`moveActive`, which skips disabled options), the match of typed
  text (`fold`, `matchOptions`: every typed word, no accents, no fuzzy match) and the marked words
  (`highlight`). CommandPalette and MarkdownEditor each had their own arrow logic; Combobox (D114)
  would have been the third. The element is a `role="listbox"`, and its input `aria-expanded`, only
  while there is an option (WAI-ARIA 1.2: a listbox owns options and groups of options). "No
  results" and a failure are said by one hidden `role="status"` outside it that is always in the
  page; loading is shown, not said. In CommandPalette the "No results" status sat inside the listbox, a failed
  search was said nowhere and `aria-expanded` was always true; a palette whose only answer is a
  failed group no longer also claims "No results".

- **D114 One choice out of many is a Combobox of our own.** `Combobox` chooses one listed value from
  `options` or from the page's `search(text, signal)`; no free text, no multiple choice, no "create".
  `Select` cannot search or ask the server, and a `<datalist>` cannot tie a label to an id or show
  loading and a failure; it stays right for a free value with suggestions. The native-first rule (D9)
  still sends short lists to `RadioGroup` and `Select`; the table is in
  `patterns/building-a-form.md`. Focus stays in the input, which points at the active option (WAI-ARIA
  APG, Combobox pattern). It opens on a click, typing and the arrows, never on focus, so tabbing
  through a form opens nothing. A click that opens it selects the label: in Chromium a letter typed
  after a click on "Germany" gave "Germanyf" and no result. The list has `tabindex="-1"`: Chromium
  made the scrolling list a tab stop, and Tab ended on the page's body with the panel closed.
  Leaving never keeps text that is not a value: an emptied field is `null`, a text equal to exactly
  one label is that option, the rest goes back. The panel is a manual popover on `place.ts`, not
  `Popover`, whose light dismiss closes on a click in the field. Its side is chosen by the tallest the
  panel has been since it opened: in Chromium, with the field 110 px above the bottom of a 600 px high
  viewport, a list of 50 rows filtered to one and back stays above it.

- **D115 Six chart colours, taken in order and tied to the thing they show.** `--ui-chart-1` to
  `-6` colour marks, never text; `--ui-chart-grid` is the divider. They are the same in every
  preset and reach 3:1 on `--ui-surface` and `--ui-bg` (3.56:1 is the lowest, slot 3 on paper's
  light page). Rules: the slots in order, never cycled; a slot belongs to its entity, so a filter
  that hides a series leaves the others their colours; a seventh series is summed into "Other";
  data that is a status takes the status tones instead, which reach 3:1 on `--ui-surface` only, so
  a chart sits on a Card. Measured with a colour-vision simulation (distance in OKLab times 100,
  for protan and deutan vision): neighbours in the order stand at least 10.5 apart, and so do all
  pairs among 1 to 3 and among 4 to 6 (at least 11.7), but across the halves 2 and 4 stand 1.5
  apart in light and 3 and 5 0.4 in dark. Neighbours are what a stack puts side by side; lines
  cross, so Chart dashes the lines of tones 4 to 6 by itself. The dash follows the tone, not the
  count of lines, because a filter must not change it. Tritan vision, much rarer, gets as low as
  3.9 between 1 and 3: names, the reading and the table carry that, as they do for everyone.

- **D116 A chart is one slider to read, and a table.** Chart draws lines or stacked bars from HTML
  and one stretched svg; every position is a percentage, so nothing is measured, nothing redraws on
  a resize and the text keeps its size (these percentages join the lengths of Skeleton as inline
  style). The plot is one tab stop with `role="slider"`: its value is the category being read, its
  `aria-valuetext` the category with every value. Arrow keys, the mouse and a finger move it, a drag
  up or down still scrolls the page. The reading is remembered by the category's key, so a push that
  moves the window does not move it; a category that leaves the window leaves the reading at that
  end. Categories run left to right in every script. The bar being read stands in a frame, not on a
  ground: success and warning bars measure 2.71 to 3:1 on light `--ui-surface-2`. The same numbers
  stand below in a table inside a native `<details>`, because a screen reader on a touch screen may
  not move a slider. Rejected: a tab stop per column (30 stops for a month) and `role="img"` around
  controls, which hides them from assistive technology. The scale starts at 0, a missing value is a
  gap, a value between two gaps a dot. While data refreshes the marks dim and the text does not. No
  draw-in, no second axis, no pie. Sparkline shares the arithmetic and the tones and is the
  opposite: one `role="img"` with a sentence, no hover, no tab stop. `just touch-probe` now measures
  `summary` and `[role=slider]` too.

- **D117 The server aggregates, the browser never sums a list.** The Dashboard recipe added up one
  page of at most 100 orders and said so in a comment; a project that copies it shows a wrong
  revenue from the 101st order on. The recipe now reads `ordersPerDay`, one live object read with a
  row per calendar day (days without an order included, oldest first), and its tile, Sparkline and
  chart share it. The window is 30 calendar days with today, before it was 30 times 24 hours back
  from now. `patterns/showing-figures.md` says which figure takes which piece. The fake engine's
  seeded rows now end at the page load instead of on 02.11.2026: since December "the last 30 days"
  held only what the demo's ticker added.

- **D118 The rows of a live table show where they went.** When the list changes and stays the same
  list, Table slides its rows to their new places and fades a new one in, over `--ui-duration`. The
  same list means: at least half of the longer one was kept and neither is over 50 rows (`moves.ts`);
  a first load, another page and a filter that brings other rows swap at once. A removed row leaves
  the DOM in the same tick, with no ghost of it to press or read out, and the others close the gap. A
  selection that starts or ends moves no row, alone or together with a change of the rows, and
  neither does another number of columns: both shift the table at once. For a swap Vue's transition
  work is off (`:css`): its leave lays the page out once per removed row, and replacing 500 rows took
  156 to 173 ms in Chromium and 1.5 s in Firefox on a busy machine, without it 22 to 56 ms. Table's
  scroll box hides its vertical overflow, because a row that slides up starts below the shorter box.
  Measured per frame in Chromium 159, Firefox 159 and WebKit 27.2, as a table and as cards: an
  insert, a delete and a new order run in 162 to 247 ms and the page never widens; under reduced
  motion every row stands at its place in the first frame. A change that starts above the screen
  swaps at once: all three engines then scroll along and the row being read stays put. In WebKit a
  table whose rows have slid once loses that (46 px, one row; not in card mode, not from the fade),
  cause unknown. Why: rows change by a push from the server, and one that jumps makes the reader lose
  the row or press the wrong one. Amends D32.

- **D119 The line under the active tab is one line that slides.** It was a border on every tab,
  transparent but for the active one; now it is one pseudo-element of the strip, placed by the
  measured `offsetLeft` and `offsetWidth` of the active tab. It slides over `--ui-duration` when
  `modelValue` changes and stands at once on the first render, for new items and for a new size, so
  counts that arrive do not make it wander. No active tab, or a strip that is not shown yet, has no
  line, and the next one does not slide in from the old place. It is a border, because forced colours
  drop backgrounds: seen in black under forced colours, and under the tab in a scrolled strip at 390 px
  in both writing directions (Chromium, Firefox). A second press half way turns it round where it is.

- **D120 Dialog and Sheet leave faster than they come.** In over `--ui-duration`, out over
  `--ui-duration-fast`, the step the token comment names for exits, through one custom property per
  piece that every duration of the panel and its backdrop reads. Chromium shows the exit; Firefox 159
  and WebKit 27.2 close at once, Sheet as well as Dialog. Measured in Chromium: gone 145 to 148 ms
  after the press, frames around the 120 ms included; reopened while closing it turns round where it
  is. Sheet keeps its column while it leaves (its parts fell into a row), and `base.css` cuts the
  transition of `::backdrop` under reduced motion for every piece, so Dialog's own rule is gone: a
  project that copies one of the two copies that rule along. A caller keeps what the panel shows for
  `--ui-duration-fast` after the close. Amends D94.

- **D121 A new step comes from the side it lies on.** After Continue the step's content travels in
  from the end side by `--ui-space-4` with a fade, after Back from the start side, over
  `--ui-duration`; mirrored under `dir="rtl"`. The attribute and not `:dir()`: Vite's build rewrites
  that to `:lang()` with a list of languages, so a built page with `dir="rtl"` and `lang="en"` was
  not mirrored; `ui-lint` fails it now (UL-015, amends D89). The old content is gone at once and the
  slot keeps its element, so typed text and the focus on the panel stay. While it runs the panel
  clips sideways: without the clip a stepper in a box without padding widens it by 16 px, with it by
  0 (Chromium, Firefox, WebKit). The panel and not the form, whose sticky ActionBar reaches past its
  edges on a phone. The rules of D86, D93, D94, D104 and D118 to D121 on what moves, for how long and
  what never does stand in one place, `patterns/showing-a-change.md`. Amends D33.

- **D122 What takes the pointer does not move itself on hover.** An interactive Card rose by
  0.125rem while hovered, which took its lower edge away from under the pointer: with the pointer
  half a pixel inside that edge and trembling sideways by 1 px for a second, Chromium counted 47
  `pointerenter` events on the card; in its middle, and at the edge without the rise, 1. The card
  keeps the stronger border and shadow and stays put, and StatusTile with `to` inherits it. A part
  inside the hovered element may still move (an arrow in a link). Extends D104 from the
  press to hover.

- **D123 A copy answers on its own button.** CopyButton is the one way to copy a value. The outcome
  stands where the press was, a check and "Copied" for 2 s or an alert and "Copy failed" until the
  next press, and a status region beside the button says it to assistive technology, also inside a
  modal dialog. A press empties that region first, and the empty text renders even where the browser
  has no clipboard and refuses at once, so a second failure is said again. The name stays the label
  in every state. The three texts share one grid cell, so the button has the width of the widest in
  every state (measured in Chromium: the same box at rest and copied in both sizes); that is why
  the short failure text is short in both languages. A press gives the write a number, and a write
  that settles after a newer press, another value or the unmount says and emits nothing. No toast, which would answer one press twice and far from it, and
  no `execCommand` fallback, which is deprecated: the value stays selectable beside the button. The
  API key dialog drops its own timer, counter and toast for it. Amends D60.

- **D124 Three more mechanical rules, and a copy brings its tokens.** `UL-008`: a `var(--ui-x)`
  without a fallback that no file under the linted directories declares or names; CSS drops such a
  declaration without a word, so a current piece in a project with older tokens lost its pressed
  ground or its loading delay while every check said clean. It reads `tokens.css`, `base.css` and the
  presets too, and is off where no `tokens.css` is linted. `UL-009`: a hovered, focused, pressed,
  selected or current element changes no font weight, font size, letter spacing, padding, margin or
  border width, because its neighbours move with it, and a hovered one does not move itself (D122).
  Its parts and pseudo-elements may; a rule with `clip` or `clip-path` is a skip link that appears,
  and so is one that turns absolute, fixed or static, whose box may change. `UL-014`: a transition
  does not name `all`, and motion takes its time from a token; delay properties, infinite
  animations and times up to 1 ms (the reduced-motion cut) pass, and so does an `animation-duration`
  that stands alone in a style block with an infinite animation (a slower spinner). Run over the
  copies in other projects on one machine, the three found the old Card rise, bold selected tabs
  and rows, a misspelt weight token and literal times, and nothing that was in order.
  `copy-piece` stage 02 now brings over every token the copied files read and the project lacks. A
  target project gets the rules with its next copy of `ui-lint.ts`. Amends D47, D89.

- **D125 What a look may change.** Presets that only swapped colours left every project with the same
  silhouette. New tokens, each defaulting to what was there, so neutral, paper and slate look as
  before: `--ui-primary*` and `--ui-radius-button` (the primary Button apart from the accent),
  `--ui-nav*` (sidebar and phone bar on a ground of their own), `--ui-font-display`,
  `--ui-weight-display`, `--ui-tracking-display` (h1 to h4 and `.ui-display`), `--ui-text-3xl`,
  `--ui-chart`. Amends D36: a preset may give the primary Button and the current nav item a colour
  that is not the accent; the accent stays for links, state and focus. Amends D7: five more presets
  ship, `soft` (adapted from UI Stacks, MIT), `ledger`, `signal`, `harbour`, `orchard`.

- **D126 A look is a preset with its recipes.** `patterns/choosing-a-look.md` pairs each preset with a
  BrandPanel pattern, a start page and a list; `demo/src/looks.ts` feeds the same pairs to the demo's
  Looks page and a test keeps the two in step. Start pages differ in composition, not only in
  colour: `Dashboard` (equal tiles), `FigureDashboard` (one number, no cards), `MosaicDashboard`
  (unlike tiles with one lead). `Directory` is the list for records known by name. LoginPage gets an
  `aside` slot instead of a second login recipe (P2, one way per job). One project still has one
  look (P3). Charts are drawn by hand (`TrendChart`, `BarList`, `ProgressRing`): no dependency (D3).

- **D127 A brand is blended, not copied.** `scripts/brand/` turns a brand sheet (`brand.json`: colours
  by role, faces, shape) into a preset and a `DESIGN.md`. The closest shipped look keeps the
  structure (lightness of each ground, distance of text, which parts are dark), the brand gives hue,
  marks, faces and shape; three blends say how much (`accent`, `balanced`, `brand`). The primary
  Button carries the brand colour exactly and its text adapts; links use the second brand colour when
  only that one is readable; a red brand's Button turns near-black, or every action would look like
  Delete, unless `redPrimary` says otherwise; reds never tint large grounds. The result is refused
  unless every pair of `contrast.ts` passes in both themes (P7). `extract.ts` drafts the sheet from
  computed styles; an agent looks, a human confirms (`workbooks/derive-brand/`). `brands/` is ignored
  by git (D82). Presets stay the only place a brand appears: no component knows one (P4).

- **D128 Looks differ in structure.** A design review found eight colourings of one skeleton. AppShell
  gets `layout` (`bar`, `sidebar`, `top`, `tiles`), a prop because it is chosen once per application;
  how a Table is drawn (`--ui-table-*`: box or rules, header ground, stripes, text, least row height)
  and the PageHeader's band and rule (`--ui-header-*`) are tokens, so a preset carries them (P4) and a
  derived brand inherits them from its look. Defaults draw what was there. `--ui-info*` separates
  "in progress" from the accent, which also marks selection: Badge `accent` and Banner `info` read it.
  `ledger`, `signal`, `harbour` and `orchard` use all of it. Tablets and phones keep one layout. The
  demo shows every look as a whole application at `/app/<preset>/`, which the Looks page uses as
  live thumbnails, and seeds its rows up to today (tests keep the fixed date).

## The makeover (29.12.2026)

### Looks, motion and paper

- **D129 A piece picks a token by what it means, never by the colour that fits.** `--ui-surface-2`
  is the ground under the pointer, `--ui-selected` a chosen row, `--ui-current` what is on inside a
  control, `--ui-accent` the mark of what is on, `--ui-link` a word one can press, `--ui-primary`
  the one main Button, `--ui-info` work in progress, `--ui-raised` whatever floats over the page.
  Several of them hold one colour by default, and a look parts them: `orchard` presses in plum and
  marks a choice in green. Danger is two tokens, `--ui-danger` for text and marks and
  `--ui-danger-fill` for the filled Button, because a red that can be read on a dark ground is too
  pale to fill one; `--ui-danger-hover` and `--ui-danger-active` are gone. `ui/tokens.md` says what
  each token is for, and `scripts/tokens.test.ts` fails when one is missing there. Amends D36, D104.

- **D130 A look brings its own states and chart colours, and no control too low for a finger.** A
  preset is one `:root` block; `just contrast` refuses a token under a density or a media query,
  because the look would then be another one than the measured one. It also refuses a preset without
  one of the tokens in `required` of `scripts/contrast-core.ts`: the raised ground, the marks of the
  states, the chart colours. `scripts/contrast.test.ts` keeps neighbouring chart slots, 1 to 3 and 4
  to 6 at least 0.1 apart in OKLab, also for red-green blind eyes. A look that wants lower controls
  writes `max(<height>, var(--ui-touch-floor))`, so they are low for a mouse alone. The floor is 44
  px and not a rem, so it stays when somebody makes the text smaller. No look sets `--ui-touch-*` or
  `--ui-field-text-min` (`scripts/tokens.test.ts`). Amends D84, D115.

- **D131 A part that is dark by day says so.** The top bar, the navigation, a banner or the head of
  a table may be dark on a light page. The preset then sets `--ui-<part>-scheme: dark`, and what
  stands on the part takes its colours of the night by itself. This needs a browser that reads
  `light-dark()`. Vite's default targets take the function apart into values that are settled once
  on `<html>`, and the text on such a part becomes dark on dark, only in the built page.
  `build.cssTarget` therefore names Chrome and Edge 123, Firefox 125 and Safari 17.5, here and in
  the template of a project; a project with a build of its own needs the same line
  (`patterns/adding-to-an-app-that-exists.md`). `scripts/build.test.ts` reads what the build makes
  of the tokens. Amends D125.

- **D132 Two looks differ in where things stand, not only in colour.** `just look-distance` opens
  six screens of the starter application in each look, all in one typeface, and fails when less than
  34 % of what is drawn stands at another place or in another size. A high number says "not the
  same", not "good", and the run is local. Structure comes from tokens that name a form
  (`--ui-card-box`, `--ui-page-blocks`, `--ui-header-place`, `--ui-segments`), which the pieces read
  with `@container style()`; no piece knows the name of a look. Where the markup differs, the page
  recipe takes a prop (`arrange`, `pictures`), and `demo/src/looks.ts` says which look passes it.
  Two looks may share a recipe, never the arrangement of the start page. A preset derived from a
  brand takes over what its look sets, except hex colours and what the brand decides
  (`scripts/brand/preset.ts`). Amends D126, D127, D128.

- **D133 One number says how far a look moves.** Distances and scales are multiples of
  `--ui-motion`: 1 is the usual way, the looks set 0.5 to 1.25, and `ui/base.css` sets 0 for reduced
  motion. Then nothing travels, and fades keep their time, so that a panel does not jump into the
  page. A person can choose in the application, `data-motion="reduced"` or `"full"` on `<html>`, the
  only element where the number may be set, because the other tokens of motion are computed there.
  The shared movements are classes in `ui/motion.css`; a piece uses them and writes no second
  transition beside them. `--ui-duration-slow` is back, 320 ms for what crosses the screen, a Sheet
  or a Dialog on a phone. Dialog and Sheet leave with their movement in every browser, because
  `ui/modal.ts` closes the element only when the movement has ended. A new step comes in by
  `--ui-travel-lg`. Amends D86, D94, D120, D121.

- **D134 Every look ships its own letters.** `ui/fonts/<look>.css` declares the faces, the files lie
  beside it with their licence, all under the SIL Open Font License, and the preset names the
  families, so it stays tokens only. The order of import is `tokens.css`, `base.css`, `motion.css`,
  `fonts/<look>.css`, `presets/<look>.css`. A new face gets `font-display: swap` and its Latin file
  last, because both files hold the space and the later rule wins. A face for running text also gets
  a local fallback as wide as itself, so that the text keeps its place when the file arrives.
  Combining marks without places for them are cut out of the Latin file; with them the browser
  builds a letter such as "ś" from two signs. `scripts/fonts.test.ts` checks files, licences, order
  and names, and `patterns/choosing-a-look.md` has the steps. Amends D7.

- **D135 Icons have Lucide's own names, and one meaning has one icon.** `ui/Icon/icons.ts` is a
  choice from Lucide 1.96.0; `ui/Icon/LICENSE` is copied along. `ui/Icon/names.ts` says what each
  icon stands for, and a test keeps drawings, meanings and card in step, so a new icon comes with a
  meaning that no other one has. Former names still draw (`aliases`), so older copies keep working;
  a test refuses them in this repository. The size comes from `--ui-icon-sm`, `--ui-icon-md` and
  `--ui-icon-lg` (16, 20 and 24 px unless a look sets others) and no longer from the font size,
  which gave many sizes on one page. A part with small text sets `--ui-icon-md: var(--ui-icon-sm)`.
  Nobody sets a stroke by hand: the line goes from 1.75 px at 24 px to 1.46 px at 16 px, because one
  width fills the gaps of a small cog and one that shrinks with the icon looks pale. Amends D43.

- **D136 On paper stands the page alone, and each piece sees to its own part.** People hand on an
  invoice as a PDF, and the browser printed the application around it. AppShell now prints its page
  and nothing of the frame. A piece hides in an `@media print` block of its own what can only be
  pressed and keeps what can be read, so a page writes print rules for its own layout only. The rule
  has to be as strong as the one for the screen, or that one wins. Paper is light whatever the theme
  was (`ui/tokens.css`). A printed list names its search and its filters, Panes print every pane
  whole, and PageViewer with `main` prints the document instead of the page. No row of a Table is
  torn between two sheets, the names of the columns stand on every sheet, and the sum stands once at
  the end, because a sum under half of its rows is a wrong one. `scripts/tokens.test.ts` checks the
  main cases.

### Controls, forms and what opens

- **D137 What several pieces do alike is a module, `ui/<name>.ts` with a card.** `place` puts a
  panel beside its anchor and keeps it on the screen, `modal` opens every `<dialog>` and holds the
  only `showModal()`, `focus` finds the next place when the focused element goes, `submit` sends a
  call once and words its failure, `drag` lifts and drops, `now` is the one clock, `listbox` has the
  keys of a list. A control takes its box and its states from `useControl` and `field.css` in
  `ui/Field/`, a typed number comes from `useTypedAmount` (`ui/amount.ts`), an open list from
  `useOptions` (`ui/OptionList/`); Dialog and Sheet share `ui/Dialog/DialogFrame.vue`. A new piece
  takes these. The module knows the behaviour, the piece says what is particular to it: `drag` knows
  fingers and keys, Board says what a place is. The cards stand in the group Modules of `INDEX.md`.
  Extends D51, D113.

- **D138 The native element does the work, only the drawing is ours.** Checkbox, RadioGroup and
  Slider are native inputs drawn by us, Chart is read through an `<input type="range">`, Dialog and
  Sheet are a `<dialog>`. The platform then brings keys, touch, the form and the screen reader. We
  build a control only where the platform has none that does the job: a choice with a search
  (Combobox), several values (TokenField), a day, a time or an amount that is typed (D139). The open
  list of Select is drawn for a mouse alone. Phones, and browsers that cannot style it, show the
  list of the system, one line for each option without icons, so an icon never carries the choice
  alone. A page writes no bare `<input>` but the hidden one for a file, because it would miss the
  height for a finger and the words for what is wrong. Amends D9.

- **D139 Days, times and numbers are typed as text.** DateField, TimeField, NumberField and
  MoneyInput read what people write ("28.12.", "9 pm", "1.234,50", "45+44.25") and write it out in
  the language of the page. `<input type="date">` and `type="number"` follow the language of the
  browser instead, and the wheel of a mouse changes a number unseen. `Input` therefore takes text,
  email, password, search, url and tel only. A day is the text `yyyy-MM-dd` and a time `HH:mm`,
  never a `Date`, which is another day further west; a moment stays an ISO string or a `Date`. Money
  is a whole number of the smallest unit of its currency. `ui/dates.ts` counts with days and
  `ui/amount.ts` reads amounts, also for a field of your own. The X in a field and minus and plus in
  NumberField are no stops of the Tab key, because a key does the same. Amends D9, D20.

- **D140 The Field says what is wrong with a control, and not while somebody types.** The browser
  does the checking, and `ui/Field/validity.ts` holds the words and the moment for `Field`,
  `useSubmit` and `useLiveForm`: when the form is sent, and when somebody leaves a field they
  changed. A rule about a text that only the piece or the page knows goes through `useRefusal`
  (`ui/Field/field.ts`). The browser keeps one sentence for each control, so a direct
  `setCustomValidity` would overwrite another rule. An `error` from the page says something and does
  not hold the form back, because only the server knows whether the value is right by now. Outside a
  Field a wrong control has just a red line, so a control in a table row gets a Field with
  `hide-label`, too. A Field around several controls that answer one question carries `group`
  (`UL-023`). Amends D95.

- **D141 The model decides what a control shows, and no entry is guessed, cut or lost.** A value
  that the options do not hold is shown as itself, never as the first option; `selected` gives it a
  label. A control goes back to its model when the page keeps the old value, and when its form is
  reset. A text that cannot be read or found stays as it was typed, and the form is not sent.
  Meanwhile the model is `null` (DateField, TimeField, NumberField, MoneyInput) or keeps its last
  good value (Combobox, TokenField). A half typed name in a Combobox gave way to the customer chosen
  before, and the order went there. `limit` on Input and Textarea counts and refuses, because
  `maxlength` cuts a pasted text without a word. `create` lets a Combobox make an entry that is
  missing, and several values are a TokenField. Amends D114.

- **D142 What is off says why.** The pieces have a place for the reason: `reason` on Button and
  SplitButton, `hint` on an entry of Menu, `note` on an option of a list, `description` on Checkbox,
  RadioGroup and Switch, and `blocked` of Calendar, DateField and TimeField answers with the
  sentence and not with `true`. Tabs has none: leave out a tab that nobody can open. A Button with a
  `reason` stays in the tab order and shows it on hover, on focus and on a press, by a finger, too
  (`press="show"` of Tooltip). The arrow keys of a Menu reach an entry that is off. In Checkbox,
  RadioGroup and Switch the box fades and the words do not, because the reason has to be readable.
  Off is only what the person cannot bring about here; a submit is never off because a field is
  wrong (D96). Amends D90, D91.

- **D143 A press acts once, and the last press counts.** The rest of a press does nothing to what
  came into its place. Button drops the repeats of a held Enter, `swallowRest` (`ui/modal.ts`) the
  second half of a double click on something that opened or closed, and `useSteady` (`ui/steady.ts`)
  every press in the 500 ms after one action took the place of another. Of several presses or
  searches the newest counts, however late an older answer comes (Switch, `useOptions`, CopyButton).
  An answer about a record or an opening that is gone changes nothing (`useLiveForm`, `useModal`).
  Enter and Tab before the answer of a search wait for it, so what a key does does not depend on the
  speed of the server. A dialog takes no press while it fades out. Amends D91, D94, D120.

- **D144 The answer to a press stands where the press was.** `useSubmit` (`ui/submit.ts`) gives the
  Button `loading` and then `done`: a tick in place of the words for 1.5 s, with the same width and
  the focus where it was. A refusal is a sentence from `errorText`, at its field, else beside the
  button, above the actions of a Dialog or Sheet (`error`), or under the Switch (`save`). A toast is
  for work that ends elsewhere and for a change with a way back. The fields of a form on a page stay
  open while it saves, and what is typed meanwhile is the next change. The body of a Dialog or Sheet
  is `inert` while it is `busy`, because it closes with the answer and the text would be lost.
  CopyButton shows the same tick for 2 s at the width of its own label; only its refusal, which is
  always in words, may be wider. Amends D91, D123.

- **D145 A lost answer claims nothing, and no wait is endless.** A call whose answer is lost may
  have arrived. So the sentence says that the server did not answer, not that the call failed, and a
  second try must not make a second order. `useSubmit` hands its call a function `once(content,
  make)`: the same content sent again gets the same Idempotency-Key, and changed content a new one.
  A form that creates something uses it (`NewOrder.vue`, `NewCustomer.vue`). Many calls behind one
  press are one step (`together` in `ui/undo.ts`): all happen or none. A wait has an end, after
  which the piece goes on without the answer: a read of the session is asked again after 10 s, a
  sign-in gives up after 30 s (`ui/session.ts`), and 10 s after its call a Switch shows what the
  page says, not what was pressed. Where a long wait is right, as for an upload or an answer of the
  agent, the person can stop it.

- **D146 What can be taken back asks nothing, and what cannot asks in the page.** A change with a
  way back runs at once through `change({ text, do, undo })` of `ui/undo.ts`, which offers Undo in a
  toast for 10 s and on Ctrl or Cmd and Z. A question that comes every time is not read. Where the
  server answers a token, `undo` hands that back, because only the server knows what the call did.
  Discard in a DetailForm has its Undo in the bar. Before something final `useConfirm`
  (`ui/Dialog/confirm.ts`) names the act and the object, waits for the call and shows why it was
  refused; afterwards the history is cleared, so that no older undo asks for a row that is gone.
  Typed text is not lost without a question: a Dialog or Sheet asks in the place of its actions, and
  leaving a page asks in `LeaveDialog` with "Save and leave". `window.confirm` is only the fallback
  of `useLeaveGuard`. Amends D96.

- **D147 What an application has once stands in its root.** The Toast host, `provideUndo()` and
  ShortcutSheet belong there, as in `demo/src/samples/SampleRoot.vue`. A page calls `toast()`,
  `useUndo()` and `useShortcuts()` and sets up no second one, because two histories would answer the
  same key. Undo is offered in one toast at a time: three of them would take back in the wrong
  order. The history keeps the last fifty steps and belongs to one person; `clear()` empties it when
  another one signs in. Ctrl or Cmd and Z in a field stays the browser's as long as the field has
  something to take back. A page that also has to work without such a root, as WatchDashboard does,
  brings a history only when it finds none.

- **D148 A shortcut belongs to what is open and in reach.** Every shortcut is registered in
  `ui/shortcuts.ts`, and ShortcutSheet lists those, so what is shown is what works. Nothing answers
  in a dialog that is closed or on its way out, under an open modal dialog, in a part that is
  `inert`, or when the element named in `scope` or `within` is not on the page. A single letter does
  nothing behind an open panel or while somebody types. A key counts by the letter it writes; its
  place on the keyboard counts only where a layout writes no Latin letter. Two registrations of one
  key are allowed: the inner scope wins, then the later one. Single letters can be turned off in the
  list (WCAG 2.2, 2.1.4). A Button that has a key says so with `aria-keyshortcuts`, but not for a
  pair such as "g o", which the attribute cannot express.

- **D149 Nothing moves under a hand, and only a press sets a mark travelling.** An open panel keeps
  the side it took (`ui/place.ts`), a Dialog keeps its upper edge and grows downwards
  (`ui/Dialog/place.ts`), a line under a field waits until the press has landed (`afterPress`,
  `ui/Field/validity.ts`), and a name between two arrows keeps the room of the longest one
  (PeriodPicker). The mark of a choice travels for the person who pressed: RadioGroup,
  SegmentedControl, Tabs, the months of Calendar. What an arrow key changes, and what a push
  changes, stands there at once, because the eye follows the focus and nobody waits for the other.
  Under a press the words of Button, Tabs and NavList go down by 1 px together with the colour, and
  under reduced motion not at all; the box stays, so the click is not lost at its edge (`UL-017`).
  Amends D104, D119.

- **D150 What opens takes the focus by one rule and stays at its trigger.** `firstStop`
  (`ui/focus.ts`) gives the focus in Dialog, Sheet and Popover to the first control that is not the
  X. Where that is a text field on a touch screen, the box itself takes it, because the keyboard
  would cover what just opened; `autofocus` overrules both. A panel that fits on neither side lies
  over its trigger where both sides have less than 16rem; a list under a field that somebody types
  in never does. A Popover does not turn into a Sheet on a phone, because Menu and every filter
  stand on it and would bring Sheet along. The piece takes a Sheet itself where the content is long:
  RangePicker, NotificationInbox, and a list with a search or more than 7 options, for which
  `useSheet` decides while it is closed. The code that places a panel is `ui/place.ts` now. Amends
  D51, D90.

- **D151 What goes away hands the focus on.** Without it the browser puts the focus on the body, and
  the next Tab begins at the top of the page. `ui/focus.ts` has a function for each case:
  `rememberFocus` for a row or a chip that is deleted, `useKeptFocus` for a control that goes inside
  a piece, such as Retry, and `handFocusOn` for a notice that takes itself away. The focus goes to
  what stands in the place now, else to the same control of the neighbour, never to a control for
  something else, where the next Enter would do what nobody meant. On a touch screen it passes over
  text fields, whose keyboard would cover the page. Only what a person opened takes the focus; a
  card, a pane or a dock that appears by itself does not.

- **D152 Loud is the exception, and a state looks the same wherever it stands.** In a list the usual
  case is plain text, and only what somebody has to see gets a ground: `plain` on Badge, or no Badge
  at all. "Active" on nearly every row says nothing. The tones mean the same everywhere: `warning`
  waits for a person, `danger` is late or wrong, `info` is in progress. An application keeps icon,
  tone and word of each state in one table, as the `marks.ts` of the samples, and no view has a list
  of its own. What destroys is `danger-quiet` where it stands on the page, and the filled `danger`
  stands in the Dialog or the card that asks. Red means wrong or destroying, so the star of a
  required Field is muted: six red stars on a fresh form look like six errors. A Toast without a
  tone has no mark. Extends D128, which parted `info` from the accent.

- **D153 The newest toast is always seen, and what waits is counted.** Three toasts with Undo hid
  everything that came after them. `ui/Toast/toast.ts` shows the newest, then errors, then the
  others, newer ones first: three on a screen, two on a phone, fewer where they would take more than
  60 % of its height. The rest keeps its time and stands as a number above them. A toast that is
  busy, warns, fails or has an action stays until it is closed, unless it is given a `duration`; any
  other stays 70 ms for each character, 5 s at least. Work that goes on has a `key`, and its end
  speaks in the same toast; the same words twice are one toast with a count. The host moves into the
  open modal dialog, because the page around one is inert, so every modal opens through `useModal`.
  A page with something of its own at the bottom sets `--ui-toast-lift` on `<html>`. Amends D93.

- **D154 What the application says unasked moves nothing and takes no focus.** UpdateHint is a
  Button in the top bar and not a bar over the page, which pushed the work down for the least urgent
  message; only a build that the server no longer serves gets a banner (`outdated` of
  ConnectionBanner). WhatsNew is a panel in the lower corner and not a dialog, which one Enter of
  somebody typing closed for good. Where the application says which notification waits for an answer
  (`needsYou`), the bell counts those and shows other news as a dot. Before a reload UpdateHint asks
  the page by `beforeunload`, as the browser does, so every form with a leave guard and every
  running upload answers for itself. ImpersonationBanner stays, but it is no warning: acting as
  somebody else is a mode, in the primary colour, and `data-stays` keeps it on the screen. Amends
  D59, D62, D63, D64.

- **D155 The palette finds everything that has a name, and starts nothing by accident.**
  CommandPalette takes the kinds of records (`groups`), the same `nav` as AppShell, the
  application's `commands`, and by itself what the open page has bound for the agent, called what
  the Button for it says. `otherwise` offers what to do with a text that nothing matches. A result
  is a link with a `to` where it can be one, so it also opens in a new tab. The list is replaced
  once for each text, when all groups have answered or after 250 ms if some have, and what comes
  later stands below, so that no result slides away under the finger. A command that is `mutating`
  is first only when its whole name was typed, and one with `danger` asks for a second Enter,
  because whoever looks for a person has quickly typed the beginning of a command. Amends D68.

### Lists, records, figures and the agent

- **D156 A piece goes by the width of its own box, not of the screen.** It chooses its form with a
  container query or a ResizeObserver, in rem, and `ui/fit.ts` counts what a row has room for. So
  the same list is right in a drawer, beside an open record, in a frame and with text at twice its
  size. AppShell does it, too (`ui/AppShell/size.ts`). What has no room goes behind "More", into a
  second line, or away as a whole. Only what lies over the page asks the screen: Dialog, Sheet,
  Toast, the panels of the pickers. Still by the screen today are the rows of Field, DetailForm and
  RecurrenceField, the name column of Lanes and LoadGrid, ActionBar, and the grids of Dashboard,
  DetailPage, Directory and WatchDashboard. Whoever works on one of these takes it over. Amends D92.

- **D157 The shell folds what has no room, and a form begins where its list began.** AppShell has
  tabs up to 48rem of its own width: three to five of at least 4rem each, the last one More when
  areas are left over. In `bar` and `sidebar` the names stand under icons up to 64rem; above that
  there is a column, which a person can fold. What belongs to the person, such as theme, language
  and sign-out, is in `account` and not a row of icons in the bar. PageHeader takes `actions` as
  data, because a menu can only fold what it knows: the primary one folds last, one with `danger` is
  always in the menu. Its `loading` may name the part that is still on its way. A `content` page
  begins at the same edge as a `page` and is narrower at its end alone, so that nothing jumps from a
  list to its form; only in a bare shell it stands in the middle (`ui/Page/Page.vue`). Amends D92,
  D107, D128.

- **D158 A failed read takes nothing away and is never called empty.** What was read stays while it
  is read again, and when that fails. The reason stands beside it with a Retry that is busy, not
  gone, while it tries (`useFailure`, `ui/failure.ts`). There is no Retry where asking again changes
  nothing: `not_found`, `forbidden`. Placeholders are for the first read alone, and a result fades
  in only over a placeholder that somebody saw. Where nothing is there, `kind` of EmptyState says
  why: first-use, all-clear, filtered, no-access, failed or not-found. "No orders yet" after a
  failed read is a wrong statement about the data. Amends D97.

- **D159 What somebody typed belongs to its record.** The router keeps a page when only the record
  changes, and a pane shows one record after the other. A piece that keeps what somebody wrote,
  chose or read is therefore told whose it is: `record` of DescriptionList, `draftKey` of Composer,
  `placeKey` of MessageList, `conversationId` of AgentDock, `of` of ItemList, LineItems and a pane
  of Panes. Others get a `:key` with the id: DecisionCard, WorkflowStatus, ValuePicker, FileUpload,
  Figure. Nothing typed for one record is sent for another, and a draft in DescriptionList or
  Composer is there again on the way back. A new piece with a field or a mark of its own needs such
  a prop, or its card asks for the `:key`.

- **D160 What others add waits while somebody reads.** ItemList and Activity with the newest first
  keep new rows behind "2 new" while the pointer or the focus is in the list or it is scrolled down,
  NotificationInbox as long as it is open. MessageList keeps the line that is being read in its
  place. What the person did comes in at once: `useSubmit`, `useUndo` and `useDrag` run a call
  inside `own()` (`ui/changed.ts`), and ItemList asks `isOwn()`. Table and Board hold nothing back;
  there the rows slide (D118). A bar or a notice takes a place that is there already, so that it
  moves no row.

- **D161 One value saves itself, several have a Save.** A value changed where it stands (`edit` in
  DescriptionList, ValuePicker, a Switch with `save`) is saved with the choice or when the field is
  left, and a refusal is said there. Values that belong together are a form with one Save (LiveForm,
  DetailForm). A page never has one Save for all of it (`patterns/building-a-settings-page.md`). The
  Button that goes on is never off because something is missing: Stepper asks `check` and `run` of a
  step and opens the step of a refused field, and a delete that wants the name typed answers at the
  field. `canContinue` and `blocked` of Stepper are gone. Amends D33, D96.

- **D162 A list stands in its address.** Search, filters, order, page, period, tab and the open
  record are read from and written to the query by one module, `useAddress` in `ui/address.ts`. Two
  pieces that wrote by themselves in one tick lost one of the changes. The usual value is left out.
  Opening a record is a step in the history; a filter, an order and going on to the next record
  replace it, or five ticks would be five times Back. The page of a record leads back to the list as
  it was left and on to its neighbours (`ui/way.ts`, RecordNav). What only the person prefers, such
  as columns, widths and the folded navigation, stays in localStorage. Saved views are left out on
  purpose: tabs and the address cover "send me this list", and shared ones need a table and rights
  on the server. Amends D32.

- **D163 A narrow row takes two lines, and a record opens beside its list.** Below 34rem of its own
  width Table shows the name left, the figure right and the rest muted under them; it does not turn
  into cards, and a matrix keeps its columns (`narrow="columns"`). The bar for ticked rows
  (`ui/Table/SelectionBar.vue`) lies in the place of the toolbar, on a phone or without a toolbar at
  the lower edge, so that ticking moves no row. DetailDrawer with the slot `list` puts the record
  beside the list from 56rem on; below that it lies over the list. Panes is for work that goes on in
  both at once, such as a mailbox; at a medium width its side pane takes the place of the list. The
  head of a table always sticks, `stickyHeader` is gone. Amends D32, D88, D97.

- **D164 What is moved by hand goes through one module, and a limit only warns.** `useDrag` in
  `ui/drag.ts` serves Board, Tree, LineItems, LoadGrid, Lanes and ColumnsPicker: the mouse after 4
  px, a finger after resting 400 ms or at once on a grip, the keys with Space. Each move can also be
  made from a menu or a dialog (WCAG 2.2, 2.5.7). The thing stands at its new place at once and goes
  back with the reason when it is refused. Undo belongs to the application, which calls
  `provideUndo()`. Too much is shown and allowed (`limit` of a Board column, a load over capacity, a
  broken link in Lanes), because a plan is wrong for a while as somebody works on it; only `refuse`
  or the server says no, and `bars` of Board says why a card may not go there. A component for
  sortable lists is left out: `ui/drag.demo.vue` shows one. Amends D67.

- **D165 Long lists are drawn whole.** Nothing is virtualised, because find in page, marking text
  over several rows, printing and the place of the reader would break. The cards say how far that
  carries, measured in Chromium: Table about 500 rows, MessageList 1,000 messages in 199 ms with a
  development build, Tree 1,000 rows in 160 ms, Board 60 frames per second with 200 cards, CellGrid
  500 cells at most. Beyond that a list has pages. What keeps it fast: a row that did not change is
  not drawn again (`v-memo`), the rows of a table with more than 50 do not slide
  (`ui/Table/moves.ts`), and from 200 rows on the controls of a Tree row are made when it is seen.
  The one exception is Lanes: from 40 rows on it leaves out the bars of rows more than 600 px out of
  sight (`ui/blocks/Lanes/far.ts`).

- **D166 Not known is said, and no number is rounded into another one.** A figure takes `null` and
  says "Not known yet" (`ui.notKnown`) or why (`missing`). 0 is drawn as 0, the unknown is dashed or
  a gap. A sum that lacks a part is not filled up: Chart says "Incomplete", ShareBar and BarList say
  it is not known, LineItems says how many lines count nothing. Percentages are rounded together so
  that they make 100, and near the ends they read "<1%", ">99%" and ">100%"
  (`ui/ShareBar/shares.ts`). BarList shows shares only of a `total` that the page passes, because
  the listed rows are often not all of them. The number always stands as text; the drawing repeats
  it and is hidden from a screen reader or named with the same values.

- **D167 There is one chart, and it is read above the plot.** Chart draws lines, areas, steps and
  bars, above and below zero. TrendChart is gone, because two pieces drew the same thing. A
  comparison is `compare` of a series and always grey (`--ui-chart-quiet`). The values that are read
  stand above the plot, at rest the latest ones, because a tip over the plot covered most of it on a
  phone. The plot is a native `<input type="range">`, which brings keys, touch and screen readers; a
  `div` with `role="slider"` gave none of that to a finger. 0 is on the scale except with `fit`. The
  table with the same numbers stands in a Disclosure. Beside a single number stands a grey Sparkline
  with only its latest value in colour. There is still no second axis, no pie and no chart library.
  Amends D115, D116, D126.

- **D168 The agent works inside the open dialog, and the press on the page is the yes.** Ring,
  pointer and line are a manual popover that moves into the open modal dialog (`ui/agent/layer.ts`),
  because a dialog makes everything outside it inert whatever its z-index. Targets are looked for
  there first. Before a change AgentCursor stops at the real button and says what it does, and the
  person presses that button; there is no second one for it. Only what no key can press, such as a
  row, is answered in the line. A step counts as done only when something happened
  (`ui/agent/refusal.ts`). Tour shows and AgentCursor does, from one plan, and both work without a
  chat. A plan written by hand is allowed for the first use of a page and for a demonstration.
  Amends D25, D28, D52, D108.

- **D169 In the dock a question goes to the top, and its answer grows below it.** The text stands
  still while it is read, and the list no longer follows its end. Stop stands where Send was while
  the agent answers, and the field stays open: what is sent with Enter meanwhile waits and goes out
  after the answer, but not after one that failed or asks for a yes. The steps of an answer stand in
  a Disclosure, which opens by itself when one fails, unless the person closed it. What the agent
  may do with a question is `modes`, in words beside the field. In a request for approval both
  Buttons carry the name of the call in `data-action`; a drive plan still can press neither, because
  everything inside `data-agent-ui` is out of its reach (D108). Amends D98, D110, D111.

- **D170 A yes belongs to what was on the screen.** Between reading and pressing, a colleague or a
  push may change the record. The press then approves something nobody read. So an answer carries
  what it was given for, and the server refuses it with that reason when it is no longer so. The
  samples do this: an approval in `demo/src/samples/documents/` sends the version that was read
  (`newerVersion`), the confirmation of an order in `erp` the days that were offered (`offerGone`)
  and a count the stock it began from (`booksMoved`), the desk in `agents` the payments of the
  request (`otherLines`). DecisionCard takes no press for half a second after one of its `values`
  has changed (`ui/steady.ts`). An amount in the words of a Button comes from the same field as the
  one in the card, or the two could differ.

- **D171 After a decision the next one opens, and a second press decides nothing.** Where people
  answer one thing after the other, the next record takes the place of the answered one. The focus
  goes to its title or its row, never to the button that decides: the second half of a double click
  or a second Enter must not approve what nobody has read. Panes moves the focus by itself when the
  record named in `of` changes, and for 400 ms does nothing with the second half of a double press.
  A key may approve what a colleague asks for, as A does in the samples erp and documents, never
  what an agent asks for: the desk in `demo/src/samples/agents/desk/` has none, as the dock has none
  (D111). No sample has an "approve all" for requests, on purpose.

### The collection, the site and the sample applications

- **D172 The card is data, and tests hold it against the code.** For a piece `just index` fails
  without `line` (at most 110 characters), `group`, "When to use it", "Use something else when" and
  "Load", on an alternative that links no card, and on a law without a note in
  `knowledge/laws-of-ux/`. `scripts/contract.test.ts` fails when the card lacks a prop, event or
  slot of the code or names one that is gone, and when `uses` lacks a piece the code imports.
  `readContract` in `scripts/contract.ts` is the one reader: the site, the published files and `just
  needs <Name>` come from it. `INDEX.md` is one read of at most 20 KB; its end says what the
  collection does not have and what to take instead (`scripts/not-here.ts`). The laws of a piece
  stand on the card only. Where the code puts a message key together (`ui.${...}`), the card lists
  the keys under "Texts". Amends D10, D22, D54.

- **D173 `ui-lint` refuses the marks of a generated page and what slips away under a press.** New
  are `UL-018` capitals by CSS and letter spacing above 0, `UL-019` a coloured stripe at the side of
  a box, `UL-021` `backdrop-filter` and gradient text, `UL-022` a curve written out instead of
  `--ui-ease*`, `UL-016` travel without `--ui-motion`, `UL-017` a pressed element that moves.
  `UL-011` lets a page go without PageHeader when a comment gives the reason, `<!-- No PageHeader:
  why -->`. Tests hold three silent faults. A name registered with `@property` belongs to one file,
  because it holds for the whole document (`scripts/tokens.test.ts`). A scoped selector does not end
  in `:is()` or `:where()` behind a class of another component, or Vue puts the scope there
  (`scripts/scoped.test.ts`). What is put into a slot that a component lacks vanishes
  (`scripts/slots.test.ts`). Amends D12, D89.

- **D174 The suite has no time budget, and no test waits by a guess.** `just test` and the CI run
  the suite the same way, in four workers (`--parallel=4 --no-isolate`); only the CI gives a test a
  second try. It takes one to three minutes; while working one runs a folder, `bun test ui/Table`.
  The budgets of two seconds are given up, and so is the run in one process that looked for tests
  that depend on each other: `scripts/test/pristine.ts` puts back what a file changed on the
  document and the global object before the next one is read. A test that waits for something real
  uses `until()` of `scripts/test/mount.ts`, never a guess in milliseconds. `just test-hours` runs
  everything on New Year's night, on a leap day and when the clocks change; it is for a change to
  dates. There is no Playwright axe pass; mounted tests ask for names, roles and focus. Amends D16,
  D69, D103.

- **D175 What is copied has to run in a project that is not ours.** `just template-check` starts a
  project in both shapes and copies every piece into one, page recipes apart. It checks them, and
  the examples on their cards that need no server, under the settings of Vite's own templates, too;
  `tsconfig.json` therefore turns on `noUnusedLocals`, `noUnusedParameters`,
  `noFallthroughCasesInSwitch` and `erasableSyntaxOnly`. The server in the browser belongs to the
  copy: eight files of `demo/src/fake/`, listed in `scripts/site/project.ts`, become `src/mock/` and
  import nothing that stays behind. Decision numbers are taken out of comments on the way
  (`withoutNumbers`), because nobody can look them up there, so a comment gives the reason in words.
  An application with styles of its own gets `pieces-base.css`, the rules of `base.css` inside
  `@scope`. Amends D50, D61.

- **D176 One command copies, and it never overwrites.** `just copy` here and the published
  `copy.mjs` are the same modules (`scripts/copy/`). The command brings a piece with all it uses,
  adds missing tokens and `ui.*` texts, renames a list, a detail page or a directory for other
  records (`--as invoice,invoices`) and prints what is left to do. `src/ui/copied.json` keeps a
  checksum of each copy: `--update` replaces only what nobody changed. `start <look>` sets a project
  up and lays `<file>.new` beside a file that is there. It has two shapes, data in the browser or,
  with `--livewire`, sign-in and a server; both have the same names in `src/api/`, so no page
  changes when the server comes. `ui-start --quick` and `--full` are gone, and three of the seven
  skills go into a project. What a project gets is changed in `scripts/site/project.ts`, not in a
  workbook. Amends D1, D11, D13, D19, D55.

- **D177 The card, the demo and the code are the only sources of what is published.** The site and
  its files for agents are built from them (`scripts/pieces/`, `scripts/site/`), so a wrong sentence
  there is corrected on the card. Each `<section>` with an `<h2>` in a `<Name>.demo.vue` is compiled
  as a component of its own and shares no state with the others, so it can be pasted; the first one
  is the piece's picture and stage. `scripts/site.ts` writes every address as an HTML file with a
  Markdown twin. The build fails on a dead link, an incomplete copy order, a token that no file
  knows and a file over its budget (`scripts/site/check.ts`: 18 KB for `llms.txt` and for a piece),
  so that an agent reads a page in one go. Before that a page loses its example and `llms.txt` its
  longer lines, without a word: near the budget, look at what is left out. Amends D14.

- **D178 A rule that two places need is one module that runs in both.** `demo/src/first.ts` decides
  look, theme, density and motion, in the head of the built page and again in the script.
  `scripts/contrast-core.ts` measures for `just contrast`, for a look derived from a brand (D127)
  and for the page of the site where somebody tries a colour. `scripts/examples.ts` cuts the demos
  into examples, for the site and for the published files. That sets limits: `first` imports
  nothing, because `demo/plugins/head.ts` writes its source into the page, and `contrast-core.ts`
  touches no file and no process. Two readings of one rule differ sooner or later, and then a page
  flashes in another look, or the site offers a colour that the gate refuses. A rule that has to run
  in a further place is moved into such a module, not written again.

- **D179 A run report is written only when something was wrong.** Every workbook run still ends with
  one line in `journal/<yyyy-mm>.md`. A report in `journal/runs/` is added only when an instruction
  or a card was wrong or missing, a gate failed for an unclear reason, a question had to be asked or
  a detour was taken; it has only the sections that say something
  (`workbooks/_shared/learn/CONTEXT.md`). Before, every run wrote a report, and most of them said
  that nothing had happened. `groom` still compiles the reports. Amends D53.

- **D180 A picture on the site is the running piece, and it leaves the page around it alone.**
  Gallery, search and looks show live components and applications. Screenshots would be one file for
  each piece, look and theme and wrong after every change; the committed ones (D15) are for agents.
  What must have a width of its own runs in a frame, which loads once and hears of changes by
  message (`demo/src/samples/bridge.ts`, `demo/src/site/pieces/stage-frame.ts`). A frame that is
  sent to another address adds a step to Back, so it gets a new `:key` instead. Nothing in a picture
  takes the focus or scrolls the page (`demo/src/site/pieces/quiet.ts`), and a demo has a router of
  its own (`own-router.ts` beside it), so a link in it does not leave the page.

- **D181 A sample application is a world on the mock server, in a document of its own.** `define()`
  in `demo/src/fake/world.ts` takes tables, reads, calls and uploads and derives the descriptors the
  pieces expect; a project without a backend gets the same engine. A state that many views compute
  from at once, or that a simulation moves on, may live in a store of the sample instead
  (accounting, chat, agents). A figure with rows behind it is computed from them and stored nowhere,
  and a count that stands in the navigation, on the page and in a toast comes from one function or
  one read, because nobody believes an example whose sums disagree. The site shows a sample in an
  iframe: media queries, `dvh` and modal dialogs do not answer to the width of a `div`. "Start over"
  loads the document anew instead of resetting state by hand. Steps for a new one:
  `demo/src/samples/README.md`. Amends D50, D128.

- **D182 A sample begins at one fixed moment and lives on a clock of its own.** `now` in
  `demo/src/samples/index.ts` is the moment every visit begins at. `installClock` makes it the
  `Date` of the page, so each piece counts from it; it only runs forward, since Vue drops an event
  that is older than its listener. What others do later is planned with `clock.after`, never with
  `setTimeout`: a jump of the story brings it along, and `?still=1` holds it back for pictures. A
  pause in somebody's typing stays an ordinary timer. Moving all dates to the day of the visit was
  rejected: "due today", the weekdays, the figures of the story and every picture would differ from
  visit to visit. A sentence of a story takes its figures from the running state, or
  `story.mounted.test.ts` compares it with the page. The demos of the pieces keep the real time.
  Amends D117, D128.

- **D183 What a person does in a sample can be taken back, and a test takes it back.** A command
  answers with its way back, which `ui/undo.ts` offers. It puts back the rows it touched and never
  the whole state, so what a colleague did meanwhile stays. Each of the six applications has a test
  that runs commands in a row, undoes them in reverse and compares with the start; in a state of
  many tables this is the only way to notice a forgotten one. A world of the mock server answers an
  undo token by itself (`demo/src/fake/store.ts`; erp, documents, projects); a store of its own
  answers with the function (accounting, chat, agents). What nobody can take back is asked in a
  dialog and then calls `clear()` of the history (`final` in accounting, `runForGood` in documents).

- **D184 The data holds a reason and its facts, the view makes the sentence.** A command refuses
  with a code and the facts it is about, such as `noRoom` with the place and the quantity that still
  fits, and never with a text. The sentence stands in the messages of the application under
  `<app>.refused.<reason>`. The one place that sends commands makes it and hands it on as the
  message of the error, which `errorText` of `ui/submit.ts` quotes in a toast, a form and a banner
  alike. The notifications of accounting and documents and the histories of erp, documents and
  projects are kept the same way. The sentence then follows the language of the reader, and a test
  can name the reason. What a person wrote stays as it was written. English in the samples is
  British (`locales` in `demo/src/samples/sample.ts`), so that dates and first days of the week fit
  the companies they show.

- **D185 Eight keys of an address belong to the site, and an application never sees them.** `look`,
  `theme`, `density`, `width`, `show`, `story`, `still` and `bare` (`reserved` in
  `demo/src/samples/address.ts`) are taken out before a router reads the address and put back on
  every link, so a sample must not use these names in its own query. The pages of the site leave the
  first three alone in the same way. What an address says wins over what this browser chose before
  and is not remembered; only a press by a person is. A press replaces the address and adds no step
  for Back. `/app/<id>/` names a sample application, each in a look of its own (`samples.test.ts`).
  The old address of a look, `/app/<look>/`, leads to the starter application in that look. Amends
  D128.

- **D186 Left out on purpose.** No PDF engine: it would be a heavy dependency in every copy of
  PageViewer, so the server makes pictures of the pages, or a project puts its own library into the
  `page` slot. No six boxes for a one-time code: paste, autofill and Backspace would have to be
  rebuilt, so LoginForm draws dashes under one input. No read-only Checkbox, RadioGroup or Switch:
  what nobody can change here is a line in a DescriptionList. No room kept for an error line: many
  empty lines in a long form cost more than one move. No SplitButton that remembers the last way: it
  would change what a practised hand does without looking. No time left on an upload: the bytes are
  known, the line is not. No toolbar in Textarea: that is Composer or MarkdownEditor.

- **D187 What else is different today from what an older decision says.** Tabs with a `count` is
  what was `CountedTabs` (D32, D34). FacetFilter also narrows by a span of time and by an amount,
  beside the values with their counts (D31). Dialog, Sheet, NumberField and Combobox have a size
  `xl` besides the three of D44. The demo has one `<link>` for the preset at a time, whatever the
  number of looks (D45). Release notes are read by `ui/releases.ts` (D62). The list of targets known
  to be too small in `scripts/touch-probe.ts` is empty (D87). Dashboard reads `live.sales`, twelve
  weeks added up by the server (D117); that a browser never sums a page of a list still holds. There
  is no D105: it was withdrawn in the round that wrote it, and the number stays unused. Amends D31,
  D32, D34, D44, D45, D62, D87, D117.

- **D188 No pictures of the pieces in the repository.** `screenshots/` held two for each demo and
  is gone, and with it `just screenshots` and the step of the pipeline that asked for them. A
  picture was only checked for being there, so most were older than the piece they showed, and a
  reader could not tell. New ones for 133 demos in one look of eight would have cost about 17 MB in
  every clone at each change of a token. The site shows every piece as it is today, in all looks,
  and `just look` makes the picture somebody wants, in the look, width and theme asked for.
  `scripts/demo-browser.ts` is what was shared of the old script. The README has one picture of the
  samples. Amends D15, D16, D46.

### Found in the last round

- **D189 Beside its list an opened record is no step in the history.** D162 counts every opening as
  a step. That holds for DetailDrawer, where nothing was open before, and for a phone, where the
  record covers the list and Back has to lead to it. In Panes with room for both, something always
  stands beside the list. There a choice replaces the address, or whoever has looked through twenty
  rows presses Back twenty times to leave the page. The page reads `room` of Panes: where it is
  `narrow`, only one pane fits and going from the list to a record is a `push`, else a `replace`.
  `demo/src/samples/erp/useBeside.ts` does it for any list of records. Amends D162.

- **D190 Where a record stands now is asked in one place.** Search, toasts, notifications and links
  in a text all lead to records, and a record moves: in the sample `accounting` a bill is on the
  desk while it is checked, afterwards among all the others. So an application has one function that
  answers with the address, and a view does not put one together itself. Otherwise a toast or a
  search result leads to a list that the record has left. Under `demo/src/samples/` see `placeOf` in
  `accounting/parts/places.ts`, `recordRoute` in `erp/records.ts` and `addressOf` in
  `chat/places.ts`. Extends D162.

- **D191 What can be seen already is not told again.** `toast()` shows whatever it is given, so the
  application checks first whether the news stands on the screen. In the sample `agents` a request
  that arrives is a toast on other views, but on the desk and on its own run it is only said to a
  screen reader; the toast goes when somebody has decided. In `chat` a message that is in sight
  brings no toast. What the person has just caused is no news to them either. The two places to read
  are `demo/src/samples/agents/news.ts` and `demo/src/samples/chat/notices.ts`. Extends D154.

- **D192 What is on its way is kept for each record, not for the page.** One `busy` for a whole list
  turns every Button in it, or it swallows the press on the next row without a word. A page with a
  step in each row holds the ids that run, `const running = reactive(new Set<string>())`. The Button
  of that row gets `loading`, a second press on it does nothing, and the other rows go on.
  `pages/WatchDashboard/needs.ts` does this, and `ui/ItemList/usePull.ts` for a row that is pulled
  aside. `useSubmit` has one `busy` because a form is one thing. Extends D143.

- **D193 What is leaving takes no press.** A row, a bar or a toast that fades is still on the page,
  for about 120 ms, and its Buttons still work: a second press on the bar of the ticked rows
  recorded a payment twice. Whoever gives something a way out therefore sets `inert` on it in
  `@before-leave` of `Transition` or `TransitionGroup`, as the bar of Table, Toast, Panes, Activity,
  NotificationInbox, ApiKeyManager and FileUpload do. This also keeps the keys and a screen reader
  out. A script that looks for the rows of a list leaves out those with `inert`, or it gives the
  focus to one that is about to vanish. Extends D143.

- **D194 What folds is a Disclosure, not a bare `<details>`.** A bare one opens in one frame beside
  pieces that grow, and its row needs a ground and a ring of its own. Disclosure is a `<details>`
  too, so find in page and the agent work as before. The table under a Chart, the changes in
  Activity, the sources under a text in Citation and the steps of an answer in AgentDock use it.
  Checklist keeps a `<details>` of its own, because its column of signs would have to move behind
  the arrow. The lines of a report in FeedbackCapture still have one, too. Extends D138.

- **D195 The ring goes by the last key where `:focus-visible` does not.** For a control that
  somebody tabs to, `:focus-visible` is right. It is not where a piece moves the focus itself:
  Safari gives no ring to a radio that an arrow key went to, and gives one to a picture that was
  opened with the mouse, and a menu opened by pointer would have a frame around all of it. Such a
  piece notes whether a key or the pointer was used last and draws the ring by that: `data-keys` in
  RadioGroup, SegmentedControl and Spotlight, `data-ring` in Lightbox, `data-unringed` in Menu. A
  script asks `focusVisible()` in `ui/Tooltip/tooltip.ts`. Extends D9.

- **D196 What a piece says on itself reaches every piece inside it.** Two names leaked. A private
  custom property such as `--_rule` is inherited, so the lines of a Table changed their colour
  inside a piece that used the same name. A mark such as `data-wide`, asked for as
  `[data-wide] .part`, is also found on an ancestor: a mark on AppShell put the ticks of a Table
  into the wrong line on a phone. So a piece gives every private property it reads a value on its
  own root (`scripts/tokens.test.ts` holds that for the lines of Table), and a selector names the
  element it means, `.ui-table__box[data-wide]`. What holds whole pages gets a mark of its own name,
  `data-wide-bar`. Extends D173.

- **D197 The built stylesheet can say less than the source.** Vite's minifier writes
  `border-image: none` as `border-image:`, which a browser drops, so the line that should end goes
  on. This shows only in the built page. Write the long form, `border-image-source: none`.
  `scripts/site.ts` stops our build when a property in it has no value (`emptied` in
  `scripts/site/check.ts`). A project that copies a piece has no such check, so the piece itself has
  to survive the minifier. `light-dark()` (D131) and `:dir()` (D121) are the other two cases that
  were found. A fault that nobody sees under `just demo` is looked for with `just site`. Extends
  D131.

- **D198 Paper gets what a ground says, and nothing that is still moving.** Browsers leave out the
  grounds of a page when they print. Where the ground is the statement, as in the filled part of a
  bar, a tick or a Switch, the piece sets `print-color-adjust: exact`; a ground that only decorates
  stays away. A page is laid out anew for paper and printed at the first moment of its animations,
  so whatever fades in left an empty place; `ui/base.css` turns all animations off there. What is
  one thing, such as a tile or a card of Directory, gets `break-inside: avoid`. The head of a page
  stands over it in every look, because in the margin it narrows every sheet. Amends D136.

- **D199 Colours that have to be told apart are measured against each other.** Contrast with the
  ground says nothing about two colours side by side. So a test holds their distance in OKLab in
  every look and theme: a chosen row from a hovered one (0.03), the open row from the page (0.035),
  the bar that counts from the quiet ones (0.1), a Badge for good from one in the accent (0.035).
  Where a look cannot part two of them, one is drawn in another way: `ledger` has two greens, so its
  accent Badge is filled (`--ui-badge-accent`). A look derived from a brand gets another `--ui-info`
  when that is within 35 degrees of the accent's hue, or running would look like chosen. Extends
  D127, D130.

- **D200 A test plays what jsdom leaves out.** jsdom lays nothing out, moves no radio by an arrow
  key and fires no `focusout` when the element with the focus is taken off the page. Chrome does
  that in the middle of Vue's update, which can draw the piece a second time before `onUpdated`, and
  what `onBeforeUpdate` has remembered must survive it (`MessageRow.vue`). The tests of Board and
  MessageList send the event themselves. `usePopovers()` in `scripts/test/popover.ts` plays the
  popover; as in a browser, closed and opened in one go is a single `toggle` event. A green suite
  says nothing about widths, overlaps and small targets: `just look` and `just touch-probe` do.
  Extends D69, D174.

- **D201 The history of `main` is part of what is published.** An older copy has no entry in
  `src/ui/copied.json`, only the commit in its first line. `--update` compares it with the file as
  that commit had it, read from the checkout or from GitHub, and replaces it when nobody has changed
  it. There is no list of checksums beside that. So `main` is never rewritten, and a copy is made
  from a commit that has been pushed. Where a commit cannot be read, every such copy from it counts
  as changed, and the new version is laid beside it as `.new`. When GitHub does not answer, the
  command stops before it writes, because that says nothing about the commit. Amends D176.

- **D202 What else has changed since D188.** `demo/src/api/runtime.ts` and `vue.ts` are the files of
  livewire's release v1.2.0 with one line on top, so the wait for a release in D73 and D83 is over.
  An upgrade copies both again and edits neither. The pipeline runs the checks, the tests and the
  build side by side, the tests in four parts on four machines (`--shard`) with four workers each,
  and the site goes out only when all three have passed. So the command that runs the tests stands
  in two files, `justfile` and `.github/workflows/ci.yml`, and a change to it goes into both. Amends
  D73, D83, D174.

- **D203 What is said of a lost connection has a line of its own at the foot of the page.**
  ConnectionBanner hung over the page so that nothing moved, and looked for a place where it covered
  nothing: in the widest gap of the top bar, beside the title, between the heads of panes, under
  them. Every repair helped the view it was made for. Measured in all views of the samples, in eight
  looks, it still lay on something in three places at 1280 pixels and in more than a hundred at 390,
  and its small sign lay on Search and New issue for as long as the connection was gone. No place is
  free on every page, so the page makes one. The line stands at the end of the column of the page,
  over the tabs of a phone, and the page is as much shorter. AppShell measures it (`data-foot`,
  `--ui-shell-foot`) and counts it into `--ui-sticky-bottom`; a pane or a dock that covers the tabs
  ends above it. At the top it would push the page down under the finger each time a train goes into
  a tunnel. At the foot what one reads keeps its place, and only what stands on the lower edge goes
  up by the 32 pixels of the line. It covers nothing, so it has no X and no small sign: for eight
  seconds it stands on the ground of a warning, then it is quiet and still says since when. Amends
  D34.

- **D204 Whatever is held down shows it, by one rule.** `ui/base.css` lays a shade of its own ink over
  the ground of every button and `summary` while a finger or the mouse holds it, and switches off
  the browser's blue box, which stayed over the sheet the press had opened. A link keeps that box, in
  the ink of the look, because it leads away. A piece that shows it in its own way sets `background` in
  its `:active` rule, and `background: none` when a part inside shows it (Switch, Tabs, AvatarGroup).
  A rule that gives a button its ground at rest and is stronger than one class writes
  `background-color`, or it takes the shade away. Extends D104.

- **D205 The published site is few files.** GitHub Pages turns a whole network away, for a quarter of an hour, when it
  asks for some thousands of files in a minute: that happened to the first check of the published site.
  The build had one file per piece, 156 requests for the start page. What many pages share now goes
  together in four groups (`demo/vite.config.ts`): 71 requests, and a walk through seven pages takes
  294 instead of 447 and weighs less. `copy.mjs` waits when it is refused, three times, and then says
  what to do. Whoever checks the published site opens it once; long series run on a local build.

- **D206 An open tab survives a release.** A release takes the files of the one before away, and a tab that was open asked
  for them in vain: every link to a page it had not loaded yet was dead, without a word. `ui/outdated.ts`
  loads such a page as a whole, with the new files, never in a circle and never without a connection. The
  site, the samples and both templates have it. A project that began earlier copies `outdated` and calls
  `loadAnew(router)` where its router is made. `UpdateHint` still says that a new version is there.

- **D207 Nothing is published that does not start.** The groups of D205 were blank for six minutes on the published site.
  They matched `/ui/` anywhere in a path, and the pipeline works in a folder `ui/ui`: every file fell
  into the wrong group and the files waited for each other in a circle. Types, tests, links and the
  build on another machine were all green. A rule about paths now begins at the root of the repository,
  and `scripts/opens.ts` opens a page of every kind and every sample of the built site in the pipeline,
  before the upload. `just opens` does it here.

- **D208 The published copy command is TypeScript, and Bun runs it.** Everything here is TypeScript for Bun; the command alone was
  published as JavaScript, its types taken out, so that Node and Deno could run it too. Whoever read it before running it read
  something nobody had written, and every text had two tools in it. `copy.ts` takes the place of `copy.mjs`: the
  modules of `scripts/copy/` as they are written, with their types and comments, one after the other. The last one,
  `published.ts`, fetches from the site and is checked like the rest; before, it was a text inside `scripts/site/command.ts`.
  A test checks the published file on its own under strict rules with nothing but Bun's types. Another runtime gets one
  sentence that names Bun. What a reader runs is `bun` and `bunx` everywhere; only the line that adds missing packages follows
  the lock file of the project. GitHub Pages sends `.ts` as a video: curl does not mind, and the links of the site download
  the file instead of opening it. `copy.mjs` was published on the same day, so nothing answers under
  its name. Amends D176.

- **D209 A developer speaks their feedback, and an agent works it off.** Typing "the second button from the left on the invoices page"
  takes longer than the repair. `Commentary` records the voice and, on one clock, where the pointer rests and what is
  pressed, so "this button" is a button with a name, a call and the file of its component. It belongs to the tab and not
  to a page: a page that is loaded anew goes on with it, each second is kept in the browser. The dev server takes it into
  `.feedback/`, which git ignores by a file of its own, has it written down and lays the words beside what was done:
  one text, `commentary.md`, that an agent reads from top to bottom. No service of ours, no database, no upload: without
  a dev server the browser saves one file. The words come from ElevenLabs' Scribe through OpenRouter: of ten models that were
  tried with German speech full of English words of the interface it made no mistake, took a second for seventeen, and its words lie
  within a tenth of a second; Whisper heard another word for "Button". A server of one's own takes its place by a
  variable. What becomes of it is the work of an agent, `workbooks/work-through-feedback/`: quick fixes are cut large and done
  at once, larger tasks are those that need a decision, data, a right or a concept. The script writes no tasks itself: a model
  without the code would guess what is quick.

- **D210 What nobody has said is production.** One build runs everywhere, so a tool for developers cannot be decided when it is
  built. `ui/stage.ts` asks once: Vite serves it, or the server wrote `<meta name="stage" content="dev">` into the page, else it is
  production. The commentary is there on development systems; in production nowhere, or for administrators where the project says so
  in `src/feedback.ts`. It is loaded behind that question, so customers do not even download it. On the site of the collection it is
  there with `just demo`, and on the published one after `?commentary` in the address.

- **D211 Every project takes feedback and works through it in the application.** The form was there (D65) and what it sent went
  nowhere: each project had to invent the other half, and most did not. Now both are a standard part of
  what `start` writes, in both shapes: "Send feedback" in the menu of the account for everybody, and
  the recipe `Feedback` at `/feedback`, where a report is read, planned, done or declined. With a sign-in
  that page is for the role `admin`, asked for by the route (`meta.role`, `hasRole`) and again by the
  server. It is switched off only when somebody asks for that, in one place, `src/feedback.ts`, which the
  entry, the frame and the routes read. Four states and a priority, no assignee and no "in progress":
  who builds it has a tracker, and "Copy as a task" hands a report over, without the name of its
  writer. A report never leaves the application by itself. What came along is JSON from a browser, so the
  page takes each field only as what it should be. The table, the reads and the calls of a server stand in
  `patterns/feedback-from-users.md`; without one `src/mock/feedback.ts` answers. Extends D65.
