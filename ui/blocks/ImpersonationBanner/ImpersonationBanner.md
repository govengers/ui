---
name: ImpersonationBanner
tier: block
group: Accounts
line: The mode an administrator is in while acting as another user: who, how long, and the way out
intent: [impersonate, view as, support mode, impersonation, act as user, login as user, admin acting as, stop impersonating]
uses: [Avatar, Button, Icon, now, session]
livewire: false
status: ready
laws: [von-restorff-effect, selective-attention]
---

# ImpersonationBanner

The bar over every page while an admin acts as another user through govengers/auth's impersonation (D59):
"Acting as Marlene Okafor", how long still, that nothing can be written when the app says so, and Stop. It
is a mode and no warning, so it has the primary colour as its ground, and it stays on the screen while the
page scrolls. It renders nothing while the identity has no impersonator. Put it into `AppShell`'s `banners`
slot.

## When to use it

- Support works in a customer's account; it says for whom, by whom and for how long.

## Use something else when

- Test users in development: [DevLogin](../DevLogin/DevLogin.md).
- Any other state that lasts: [Banner](../../Banner/Banner.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ImpersonationBanner.vue` | to use it: skim; to change it: read | the behaviour |
| `ui/session.md` | wiring `identity`, `stop`, starting one | where they come from |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `ImpersonationBanner.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `identity` | `SessionIdentity \| null` | required | `session.identity.value`; `impersonator` set means impersonating |
| `stop` | `() => Promise<void>` | required | `session.stopImpersonating`. When it fails the bar says, in place of its sentence, that one may still be the other person: whether the server did it before the answer was lost is not known here. Ten seconds without an answer count as failed |
| `endsAt` | `string \| Date \| undefined` | `identity.impersonationEndsAt` | overrides `/auth/me`'s end; no countdown when neither is known |
| `readOnly` | `boolean` | `false` | the app's own rule (e.g. `authorization.Real(...)` refusing writes) |
| `signOut` | `() => unknown` | none | a second way out, offered when `stop` failed: `() => logout(t)`. A promise is waited for |

## Events

| Event | When |
|-------|------|
| `expired` | once the end passed: call `session.check()`; the server already ended it, and where the session ended with it, `onSignedOut` runs |

## Starting and stopping

`session.impersonate(subject)` (`POST /auth/impersonation`) and `session.stopImpersonating()`
(`DELETE`) are identity changes like a login: the pair ends first, the next pair serves who
`/auth/me` answers. Start it from the app's user list (a row action `data-action="impersonate"`,
admins only); govengers/auth refuses admins as targets, self, nested impersonation and inactive
users with closed codes (`already_impersonating`, `self_impersonation`, ...).

## Motion

The bar pushes the page down when the mode begins and lets it go when it ends, in `--ui-duration-move`. On a
page that opens in the mode it is there from the start.

## Texts

`ui.impersonating`, `ui.impersonatingActor`, `ui.timeLeft`, `ui.readOnly`, `ui.stopImpersonating`,
`ui.stopImpersonatingLabel`, `ui.impersonationEnded`, `ui.impersonationBack`, `ui.impersonationStopFailed`,
`ui.impersonationOutFailed`, `ui.retry`, `ui.signOut`. The time is written by `Intl` in the current language.

## Agent

Stop is `data-action="stopImpersonation"`. Never bound: drive mode pauses on it (D52).

## Gotchas

- The end comes from `/auth/me`: govengers/auth's `IdentityHandler` answers
  `impersonationEndsAt` (RFC 3339 UTC) while the identity impersonates (auth D70). Against an
  older auth, or an app's own handler without it, pass `endsAt` (the start time plus the
  configured `MaximumDuration`) or live without the countdown.
- The countdown runs on the browser's clock. A clock ahead of the server's emits `expired` early:
  `session.resume()` then still reads the impersonation and the banner says "Time is up" until the
  server ends it (the session's minute poll, or the next request).
- The time counts in minutes and in the last two in seconds, which stand out. It is not announced while it counts; that two
  minutes are left is, and the end.
- Once the end has passed the bar says "Time is up. You may still be Marlene Okafor.", as only the server knows whether it has
  ended, and the Button leads back. The `expired` handler usually replaces the identity a moment later, and the bar goes.
- Beside the name stands the `email`, else the `username`, of the account: two people may have the same name.
- When Stop or Sign out did not work, that alone stands there, with the two ways out.
- Its Buttons are the banner the other way round, in `--ui-on-primary`: a look's own Button may be a shade of the page.
- The Button stays the same one when the time ends, with the focus on it. When the banner goes, however it was ended, a
  focus that was in it goes on in the page's main part. A toast "Back as Jonas Reiter" is the app's.
- `data-stays` on its root is what AppShell looks for; its height goes into `--ui-sticky-top`, so a sticky
  table head stops under it.
