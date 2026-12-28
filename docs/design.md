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
