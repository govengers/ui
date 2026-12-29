---
name: session
tier: block
group: Accounts
line: Who is signed in, with login, logout, impersonation and the live pair
intent: [current user, who am i, sign out, session, login, logout, identity change, livewire pair, impersonate, dev login, redirect after login]
uses: []
livewire: true
status: ready
laws: [teslers-law]
---

# session

`createSession(options)` is the one place an application changes who it acts as, against
govengers/auth as it is (D56): password login with the TOTP step, logout, development login,
impersonation start and stop, and the livewire pair that follows the identity. Every change ends
the pair before the request that changes the cookie and builds the next pair from what
`GET /auth/me` answers afterwards, whatever the change did (livewire D66). Changes run one after
the other. Changes the app did not make (another tab, an impersonation auth ended) are caught by
`check()`, which runs by itself when the tab becomes visible and every minute while
impersonating. A single file, `ui/session.ts`, with `safeRedirect` for the return path.

## When to use it

- Once per application that uses govengers/auth. Every change of identity goes through it.
- The whole flow with routes and guard: [Login and session](../patterns/login-and-session.md).

## Use something else when

- The card or the screen people sign in with: [LoginForm](blocks/LoginForm/LoginForm.md),
  [LoginPage](../pages/LoginPage/LoginPage.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `session.ts` | to use it: skim; to change it: read | the behaviour |
| `patterns/login-and-session.md` | wiring it into a project | the whole flow, routes and guard |
| `templates/project/session.ts`, `templates/project/router.ts` | wiring it into a project | the instance and the guard |

Do not load:

| Skip | Why |
|------|-----|
| `session.test.ts` | the test is not copied and not needed to use it |
| other pieces | one piece per need |

It needs a server with govengers/auth: the requests go to `/auth/` directly, not through `@/api/api`, and the server that runs in the browser does not
answer them. `node copy.mjs start <look> --livewire` writes `src/session.ts` and the routes with it.

In such a project keep that file and change its `providers` and addresses: `src/router.ts` imports both from it. For an application with a router
of its own:

```ts
// src/session.ts
import { createLivePair } from '@/api/runtime'
import { createSession } from '@/ui/session'

export const session = createSession({
  createPair: (key, onUnauthorized) => createLivePair({
    identity: () => key,
    client: { baseURL: '/api/v1', onUnauthorized },
    connection: { url: () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/v1/socket`, onUnauthorized },
  }),
})
```

## API

| Export | What |
|--------|------|
| `createSession(options)` | the `Session`; make one per app in `src/session.ts` |
| `safeRedirect(raw, fallback = '/')` | a same-origin path from `route.query.redirect`, else `fallback` |
| `identityKey(identity)` | `provider:subject`, `impersonator>target` while impersonating, `""` for nobody |
| `hasRole(identity, role)` | whether they have it, for a route or an entry in a menu; the server refuses all the same. govengers/auth calls the one of administrators `admin` |
| `AuthError` | a refused auth route: `status` and govengers/auth's closed `code` |
| types | `SessionIdentity`, `RedirectProvider`, `DevUser`, `PasswordCredentials`, `LoginChallenge`, `SessionOptions` |

Options: `createPair(key, onUnauthorized)` (required: builds the pair, passes `onUnauthorized`
to both the client and the connection), `providers` (redirect logins), `paths` (`me`,
`password`, `impersonation`, `dev` prefixes, govengers/auth defaults), `onSignedOut` (route to
the login page), `patience` (how long one call may take, in ms, instead of the 10 s for a read and the 30 s for a change), `fetch` and `navigate` (tests). A redirect provider's `name` is the identity's
`provider` after its login: the OIDC provider's `Name` (`company` for `/auth/oidc/company`),
`github` for GitHub; a wrong name logs out through the password route instead.

`Session`:

| Member | Route | Notes |
|--------|-------|-------|
| `pair`, `identity` | | shallow refs; `livePlugin(session.pair)`; `identity` is `null` for nobody |
| `resume()` | `GET /auth/me` | call before mounting, and on the route an OIDC or GitHub login returns to |
| `check()` | `GET /auth/me` | takes the fresh identity (roles, name); a new pair only when the key changed; runs on tab or window focus and every minute while impersonating |
| `login({ identifier, password })` | `POST /auth/password/login` | `{ challenge: 'totp' }` (a code is owed) or `{ challenge: 'totp_setup' }` (enrol first), else `{}` |
| `login({ ..., code, backupCode })` | `POST /auth/password/totp/verify` | the second step |
| `logout()` | redirect provider: `GET <prefix>/logout`; dev login: `POST /auth/dev/logout`; else `POST /auth/password/logout` | by the provider of whoever made the session (the impersonator while impersonating); the password route ends any session but needs the password provider mounted |
| `devUsers()`, `devLogin(id)` | `GET /auth/dev/users`, `POST /auth/dev/login` | unwraps `{ users }`; `[]` when the server has no dev login (404); another body throws |
| `impersonate(subject)`, `stopImpersonating()` | `POST`, `DELETE /auth/impersonation` | identity changes like a login |
| `loginHref(provider, redirect)` | `<prefix>/login?return_to=` | sanitised through `safeRedirect` |

## With livewire

The session owns the pair: `livePlugin(session.pair)` and every composable follow it. A 401 from
the client or a 4401 close of the current pair resumes. When that, a `check()` or a change (an impersonation
that is ended after the session was) leaves nobody where someone was signed in, `onSignedOut` runs once;
after `logout()` it does not, there the application knows. An earlier pair's callback is ignored, and
so is the anonymous pair's (nobody cannot be signed out; resuming would only rebuild it). When
`/auth/me` is unreadable the pair stays ended and the session retries with backoff (1 s doubling
to 30 s) until it reads an answer; no answer within 10 s, read to its end, counts as unreadable. A login, a logout or an
impersonation without an answer within 30 s fails (`TimeoutError`), and whoever the session belongs to then is read. A `check()` without
an answer is made again in the same way, while the pair serves on. Several at once are one, and a login or a logout does
not wait for them: it reads who it is itself; a change refused by its own route keeps that refusal as its
error even when the read after it fails too.

## Gotchas

- `totp_setup` (TOTP required, none enrolled) answers `{ challenge: 'totp_setup' }`; the
  enrolment screen is the app's (`/auth/password/totp/setup`, `/enable`); its `login` wrapper
  routes there.
- govengers/auth's `/auth/me` answers `impersonationEndsAt` while the identity impersonates
  (auth D70, unreleased on 16.11.2026), so the banner counts down with no app code. Against an
  older auth, or an app's own `/auth/me` without it, the banner has no countdown and the minute
  poll notices the end.
- A redirect logout navigates away; the promise resolves before the page unloads, and the session serves nobody after it (no retry or check brings the identity back). When the page lives on anyway (Back restores it from the back/forward cache, or the navigation was cancelled), `pageshow` and the next `login`, `devLogin`, `resume` or impersonation change serve the session again.
- Never store a token: the cookie is the session.
