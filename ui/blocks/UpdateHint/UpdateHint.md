---
name: UpdateHint
tier: block
group: Messages
line: A quiet Button in the top bar when a newer version waits, and what a reload would lose
intent: [new version available, reload to update, app update, deploy notice, version mismatch, stale bundle, refresh page, update available]
uses: [Button, focus, Icon, Popover, releases]
livewire: true
status: ready
laws: [selective-attention, postels-law, fittss-law]
---

# UpdateHint

A page that stays open for days runs an old build. When the server runs another one, a Button "Update" fades into the top
bar and nothing else moves. Behind it stands which version it is, and before anything typed is lost, that is said by the
name of the field. The page never reloads under somebody's hands.

## When to use it

- Once per application, in `AppShell`'s `actions`, as the first of them: there it takes room that is free, and its
  neighbours stay where they are. On a phone and at the head of a sidebar, where room is short, it is the sign alone.

## Use something else when

- The server no longer speaks with this build, so the page cannot go on:
  [ConnectionBanner](../ConnectionBanner/ConnectionBanner.md) with `outdated`.
- What the new version brings: [WhatsNew](../WhatsNew/WhatsNew.md), after the reload.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `UpdateHint.vue`, `updateHint.ts`, `unsaved.ts` | to change it | the Button and its panel, when the server is asked, what a reload would lose |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `UpdateHint.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `version` | `string` | required | the version of this build, `import.meta.env.VITE_APP_VERSION`; `''`, `dev`, `development`, `local` and `unknown` never ask, nor does `check` run |
| `latest` | `string \| null` | none | the version of the server as a live read pushes it |
| `check` | `() => Promise<string \| null \| undefined>` | none | asks the server; a failure waits for the next occasion |
| `interval` | `number` | `900000` | how often `check` runs while the tab is visible, in ms. It also runs when the tab is seen again and when the socket reconnects, at most once a minute, with a short interval at most twice in one |
| `unsaved` | `() => boolean` | none | what only this application knows to be unsaved, a drawing for one |
| `withNextPage` | `boolean` | `false` | loads the new version by itself with the next page the person opens, if nothing would be lost |
| `reload` | `(href?: string) => unknown` | loads the page, or that address, anew | the Button stays busy until it answers; when it throws or rejects, the page is still there, the panel says so and the Button works again; opened by `withNextPage`, the page the person wanted opens as ever |
| `connection` | `MaybeRefOrGetter<LiveConnection>` | the provided pair's | whose reconnects trigger `check` |

## What a reload would lose

It asks the page the way the browser does, with `beforeunload`: a form with a leave guard ([LiveForm](../LiveForm/LiveForm.md))
and a running upload ([FileUpload](../FileUpload/FileUpload.md)) answer that by themselves. Text that nobody guards, a
half-written comment, is known from the typing and named by its label: "What you typed in “Delivery note” is lost if it is
not saved yet." A field outside a form counts as well, and one whose text was deleted; a search does not. The one typed in last is named,
the others are counted. Beside it stands "Go to the field", which closes the panel and puts the focus back there, or "Keep working"
where no field is known. The Button reads "Reload anyway" then, and the browser does not ask a second time, unless somebody goes on working
before the page is gone. When something else came to be unsaved while the panel stood open, that is said first, with the focus back on what loses nothing.

## With livewire

Pushed: the server puts its version on a live object every client reads anyway, so a deploy's reconnect carries it.

```vue
<UpdateHint :version="version" :latest="me.data.value?.serverVersion" />
```

Or asked for, at an endpoint outside livewire:

```ts
const check = async () => (await fetch('/version', { cache: 'no-store' }).then((response) => response.json())).version
```
```vue
<UpdateHint :version="version" :check="check" with-next-page />
```

## Keys

Tab reaches the Button; Enter opens the panel with the focus on its first Button, "Go to the field" or "Keep working" where something would be
lost and Reload where nothing would; Escape goes back. When the hint goes by itself, the focus goes on to its neighbour.

## Motion

The Button fades in once, in 200 ms. Nothing moves, neither when it comes nor when it goes.

## Agent

"Version 2.5.0 is ready" is said once, politely. Reload carries `data-action="reload"`; an agent that works on the page
leaves it alone.

## Gotchas

- Serve `index.html` with `Cache-Control: no-cache` and only the hashed files as immutable, or the reload brings the old
  build back and the Button returns. `with-next-page` tries each version once per tab for that reason.
- Empty a field once its text is saved, as a comment that was sent: what still stands there as it was typed counts as not saved. What is typed after that is new.
- A field that is taken out of the page counts as done with, as one edited in place or in a dialog that closed. Where the page keeps its
  text and only hides the field, behind a tab for one, say so with `unsaved`, or leave the field on the page (`v-show`).
- `with-next-page` drops what the page holds in memory only: a selection, the steps that "Undo" knows, a message on the screen.
- A part of the old build may be gone after a deploy, and Vite says `vite:preloadError`. Do not reload there without asking: what somebody has
  typed on the page they are still on would be gone. Let the error be, and say on the error page of the router that there is a new version, with Reload.
- A `beforeunload` listener of your own is called when the panel opens. Let it only answer, not act.
