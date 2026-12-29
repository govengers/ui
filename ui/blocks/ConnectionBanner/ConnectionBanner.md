---
name: ConnectionBanner
tier: block
group: Messages
line: Says what keeps the page from its server (network, server, session, version) and what still works
intent: [offline, reconnecting, socket status, connection banner, connection lost, offline notice, reconnecting notice, live status banner, session ended, outdated page]
uses: [Button, format, Icon, now]
livewire: true
status: ready
laws: [doherty-threshold, selective-attention]
---

# ConnectionBanner

The shell's word on a lost connection (D34) over `useLiveStatus()`: the true cause, since when, and what has to
wait, for as long as it lasts. Put it into `AppShell`'s `banners` slot.

| Cause | Known from | Says |
|-------|------------|------|
| `offline` | the browser's `offline` event | Offline since 14:32 |
| `server` | the socket reconnects and the network is there | No answer since 14:32 |
| `session` | the connection ended, and nobody is `signedIn` | You are signed out, with Sign in |
| `version` | `outdated` | This page is out of date, with Reload |

## Its place

One rule at every width, in every layout and on every page (D203): **it is the last line of the page, and it has its own room.** It
stands at the foot of the column of the page, from side to side, over the tabs of a phone, and the page is as much shorter.

- Nothing lies under it that cannot be scrolled free of it, so it has no X: closed it would give nothing back.
- Title, bars, tabs, navigation and what one reads stay where they are. Only what stands on the lower edge itself goes up by its
  height: an ActionBar, a composer with the last message, a toast.
- What covers the tabs of a phone (a pane of [Panes](../../Panes/Panes.md), the dock) ends above it; the line then stands at the edge of the screen.
- Not at the top: a line that comes there pushes the page down under the finger, and in the bar or beside the title there is no
  place that is free on every page.

`AppShell` measures it by its attribute `data-foot` and counts it into `--ui-sticky-bottom`. What a page fixes to the lower edge by
itself uses `bottom: var(--ui-sticky-bottom)`, or it lies on the line.

## When to use it

- Once in the shell of every application that reads over livewire.

## Use something else when

- Any other state that lasts: [Banner](../../Banner/Banner.md).
- Old rows in one list: [SearchTable](../SearchTable/SearchTable.md) says so itself.
- A new version one may take whenever it suits: [UpdateHint](../UpdateHint/UpdateHint.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ConnectionBanner.vue`, `connection.ts` | to use it: skim; to change it: read | what is shown, and how the cause is found |
| the card of `AppShell` | when it stands elsewhere than in its `banners` | what gives it the room |
| the card of `Button` | when its props show up here | what the composed piece does |
| `ui/tokens.md` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the connection |

Do not load:

| Skip | Why |
|------|-----|
| `ConnectionBanner.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `connection` | `MaybeRefOrGetter<LiveConnection> \| undefined` | the provided pair's | read once; the default follows a new pair |
| `reconnect` | `(() => unknown) \| undefined` | reloads the page | makes a new pair or leads to the sign-in. A promise keeps the Button busy, a refused one is said: "Still offline since 14:32". For the first two causes ten seconds without an answer count as refused. Given, the first two causes offer Try now as well |
| `signedIn` | `boolean \| undefined` | none | whether the application still has somebody signed in: `session.identity.value !== null`. [session](../../session.md) ends the connection each time the identity changes and makes the next one from what the server answers; while it has not answered that is `server`, not `session`. Without it every ended connection is |
| `outdated` | `boolean \| undefined` | `false` | the server speaks a newer version than this page can. A version that only waits is UpdateHint's |
| `still` | `string \| undefined` | "Saving has to wait." | what works in this application without a connection, in one short sentence: "Counting goes on." Since when stands before it already |
| `force` | `'offline' \| 'server' \| 'session' \| 'version' \| 'back' \| undefined` | none | shows this instead of the live state; docs and previews only |

## Slots

None.

## Events

None; the Button calls `reconnect`.

## With livewire

No descriptor: it reads the connection status, from the plugin's pair by default. `open` and `idle` show
nothing; `connecting` counts as lost once the connection had been open (a
going-away close reconnects as `connecting`), and the first time after ten seconds; `reconnecting` is lost; `ended` is the session, unless somebody is `signedIn`.

## Keys

Tab reaches the Button, before the page. When all is well the Button goes, and the focus is where it was before, else on the page's main part.

## Motion

Nothing for the first 1.5 s: a shorter drop passes without a word. The wait begins once, however often the cause changes. The page makes
room at once and the line slides into it from its edge in `--ui-duration`, and out in `--ui-duration-fast`. For 8 s, and again after a try that failed,
it stands on the ground of a warning; then it is quiet, on the ground of the page, and its sign no longer turns. Where what has to wait
stood in a second line, the quiet one is without it. One that asks for the person stays as it is. Another cause changes the
words and nothing else. "Connected again" stands there in green for 2.5 s,
only where a loss had been shown and there is a new connection. A network that is back, over which nothing was asked yet, is
"Online again".

## Texts

`ui.connectionOffline`, `ui.connectionServer`, both with a `...Since`, a `...Still` and a `...StillSince`, `ui.connectionStill`, `ui.connectionSession`,
`ui.connectionVersion`, both with a `...Still`, `ui.connectionTry`, `ui.connectionTryFailed`, `ui.connectionBack`,
`ui.connectionOnline`; `ui.signIn`, `ui.reload` on the Button.

## Agent

The sentence is in a hidden region (`role="status"`, `role="alert"` when the person has to act) and is said
once per cause; a try that failed is said in one of its own. The Button carries `data-action="reconnect"`.

## Gotchas

- `idle` after having been open is not a loss: the socket closed while no read needed it, and the next read
  connects again.
- An ended connection never comes back: `reconnect` must make a new pair (`createLivePair`) and put it into
  the plugin's ref, lead to the sign-in, or reload the page.
- What is on the screen stays readable, livewire keeps it. An application whose pages load on every visit
  says in `still` that they do not.
- A list that ends where the reader is, such as [MessageList](../MessageList/MessageList.md), keeps its last message in sight: its words go up with the composer.
- Under the keyboard of a phone it is out of sight with the tabs. What is written then says itself that it waits ([Composer](../Composer/Composer.md)).
- On a phone the words and a Button have one line of 53 px, without a Button 32 px, or 47 px while `still` needs a second line. Keep `still` short.
- Each cause has its own time: when the network went, when the server was first lost. That is the time of the last answer; from the next day on it has its weekday.
- When it will be tried next is not said: livewire does not tell.
- `navigator.onLine` is only trusted when it says no: "yes" may be a network without a way out, and that
  shows as a server that does not answer.
- Samples and tests play it: `window.dispatchEvent(new Event('offline'))` and `new Event('online')`.
- Mount it once, in the shell; the lists' own stale notice covers the page.
