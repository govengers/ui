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

The shell's word on a lost connection (D34) over `useLiveStatus()`. It names the true cause, since when, and
what has to wait, once in full, and then leaves a small sign for as long as it lasts. It hangs over the top
bar, ends above the page's title and main action, and never moves what one is reading. A banner that stays, such as
[ImpersonationBanner](../ImpersonationBanner/ImpersonationBanner.md), is never covered, so whose account it is and Stop
are in sight: the notice ends above it, or hangs under it where there is no top bar or the notice is higher than that, clear of the title and the main action there, too. Put it into `AppShell`'s `banners` slot.

| Cause | Known from | Says | The sign |
|-------|------------|------|------|
| `offline` | the browser's `offline` event | Offline since 14:32 | Offline |
| `server` | the socket reconnects and the network is there | No answer since 14:32 | Reconnecting |
| `session` | the connection ended, and nobody is `signedIn` | You are signed out, with Sign in | Signed out, once it is closed |
| `version` | `outdated` | This page is out of date, with Reload | Out of date, once it is closed |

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
| `reconnect` | `(() => unknown) \| undefined` | reloads the page | makes a new pair or leads to the sign-in. A promise keeps the Button busy, a refused one is said: "Still offline since 14:32", also when the notice was closed meanwhile. For the first two causes ten seconds without an answer count as refused. Given, the first two causes offer Try now as well |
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

Tab reaches the Button, the X and the sign. `Escape` in the notice closes it, as the X does. The focus goes from the
notice to the sign and back; when all is well again it goes back to where it was before, else to the page's main part.

## Motion

Nothing for the first 1.5 s: a shorter drop passes without a word. The wait begins once, however often the cause changes. The notice comes from above in
`--ui-duration` and goes in `--ui-duration-fast`. It shrinks to the sign after 8 s, unless the pointer or the
keyboard is on it or it is trying; one that asks for the person stays until it is closed. "Connected again" stays for 2.5 s,
only where a loss had been shown and there is a new connection. A network that is back, over which nothing was asked yet, is
"Online again".

## Texts

`ui.connectionOffline`, `ui.connectionServer`, both with a `...Since`, a `...Still` and a `...StillSince`, `ui.connectionStill`, `ui.connectionSession`,
`ui.connectionVersion`, both with a `...Still`, `ui.connectionTry`, `ui.connectionTryFailed`, `ui.connectionBack`,
`ui.connectionOnline`;
`ui.offline`, `ui.reconnecting`, `ui.connectionSignedOut`, `ui.connectionOutdated` on the sign; `ui.signIn`,
`ui.reload`, `ui.close` on the Buttons.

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
- Over [Panes](../../Panes/Panes.md) it keeps to the bar, and under the head of the pane that covers a phone: its name and its way back stay in reach.
  The sign is lower there, 1.25rem: what is free between the second line of that head and the first of the page.
  Side by side their heads have several names and buttons on one line: it stands between them, as near to the middle as they let it, also the sign that lies
  across the edge of a bar. The sentence takes a second line for that. Where no room is 15rem wide, and over a pane that covers a phone, it begins as the sign:
  under the heads it would lie on what is read. Opened by a press it hangs there, over the pane where it covers the fewest things to press.
- Where no bar stands over the page (AppShell with a sidebar on a wide screen) it hangs beside the title and before the
  buttons on its line, as near to the middle as they let it, the sign as well, and in two lines where that has to be; with less than 15rem between
  them it begins as the sign, and opened by a press, or where the person has to act, it hangs under both, at the end of the
  line. So it does under a banner that stays, whatever the cause; its sign lies on the edge of that banner. It follows another title and another page. The title is the first `h1` that is seen in `main`,
  and once that has scrolled away the one in the bar of [PageHeader](../../PageHeader/PageHeader.md). A page that begins with a field, its `h1` in `ui-visually-hidden`,
  has none: there it is clear of the field and of what can be pressed beside it, and the sign is no higher than the margin over them.
- In a top bar it stands in the widest gap between the areas, the search and the account, as near to the middle as that lets it, so
  that none of them is covered; the name of the application may be. Where no gap is 13rem wide it begins as the sign, and a press on
  that opens the sentence.
- Room: on a phone the notice has two short lines over the name in the top bar. A longer `still` reaches over the title, for the 8 s; under a banner
  that stays it hangs below title and Buttons then.
- Each cause has its own time: when the network went, when the server was first lost. That is the time of the last answer; from the next day on it has its weekday.
- When it will be tried next is not said: livewire does not tell.
- `navigator.onLine` is only trusted when it says no: "yes" may be a network without a way out, and that
  shows as a server that does not answer.
- Samples and tests play it: `window.dispatchEvent(new Event('offline'))` and `new Event('online')`.
- Mount it once, in the shell; the lists' own stale notice covers the page.
