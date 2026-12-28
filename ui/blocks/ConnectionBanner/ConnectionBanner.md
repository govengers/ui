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

The shell's word on a lost connection (D34) over `useLiveStatus()`. It names the true cause, the moment
the data stands at and what still works, once in full, and then leaves a small sign for as long as it
lasts. It hangs over the page under the top bar and never moves what one is reading. Put it into
`AppShell`'s `banners` slot.

| Cause | Known from | Says | Then |
|-------|------------|------|------|
| `offline` | the browser's `offline` event | You are offline | the sign "Offline" |
| `server` | the socket reconnects and the network is there | The server does not answer | the sign "Reconnecting" |
| `session` | the connection ended | Your session has ended | stays, with Sign in |
| `version` | `outdated` | This page is out of date | stays, with Reload |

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
| `ui/tokens.css` | only when changing the look | the tokens it reads |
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
| `reconnect` | `(() => unknown) \| undefined` | reloads the page | makes a new pair or leads to the sign-in. A promise keeps the Button busy, a refused one is said. Given, the first two causes offer Try now as well |
| `outdated` | `boolean \| undefined` | `false` | the server speaks a newer version than this page can. A version that only waits is UpdateHint's |
| `still` | `string \| undefined` | the general sentence | what works in this application without a connection: "Counting goes on, it is sent later." |
| `force` | `'offline' \| 'server' \| 'session' \| 'version' \| 'back' \| undefined` | none | shows this instead of the live state; docs and previews only |

## Slots

None.

## Events

None; the Button calls `reconnect`.

## With livewire

No descriptor: it reads the connection status, from the plugin's pair by default. `open` and `idle` show
nothing; `connecting` shows nothing the first time and counts as lost once the connection had been open (a
going-away close reconnects as `connecting`); `reconnecting` is lost; `ended` is the session.

## Keys

Tab reaches the Button, and the sign while it is one. After Enter on the sign the focus is on the notice.

## Motion

Nothing for the first 1.5 s: a shorter drop passes without a word. The notice comes from above in
`--ui-duration` and goes in `--ui-duration-fast`. It shrinks to the sign after 8 s, unless the pointer or the
focus is in it. "Connected again" stays for 2.5 s, and only where a loss had been shown.

## Texts

`ui.connectionOffline`, `ui.connectionServer`, `ui.connectionSession`, `ui.connectionVersion`, each with its
`...Still` sentence, `ui.connectionSince`, `ui.connectionTry`, `ui.connectionTryFailed`, `ui.connectionBack`;
`ui.offline` and `ui.reconnecting` on the sign; `ui.signIn` and `ui.reload` on the Button.

## Agent

The sentence is in a hidden region (`role="status"`, `role="alert"` when the person has to act) and is said
once per cause. The Button carries `data-action="reconnect"`.

## Gotchas

- `idle` after having been open is not a loss: the socket closed while no read needed it, and the next read
  connects again.
- An ended connection never comes back: `reconnect` must make a new pair (`createLivePair`) and put it into
  the plugin's ref, lead to the sign-in, or reload the page.
- The sentence promises that reading goes on. That is true for what is on the screen, livewire keeps it; an
  application whose pages load on every visit says something else in `still`.
- `navigator.onLine` is only trusted when it says no: "yes" may be a network without a way out, and that
  shows as a server that does not answer.
- Samples and tests play it: `window.dispatchEvent(new Event('offline'))` and `new Event('online')`.
- Mount it once, in the shell; the lists' own stale notice covers the page.
