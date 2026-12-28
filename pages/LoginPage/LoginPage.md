---
name: LoginPage
tier: page
group: Pages
line: Sign-in, signed-out and change-password screens
intent: [logout, session expired, authentication, login page, sign in page, logout page, logged out, signed out, change password, sso login, authentication screen]
uses: [AppShell, Page, PageHeader, Card, Banner, Button, Field, Input, LoginForm, submit, agent]
livewire: false
status: ready
laws: [pareto-principle]
---

# LoginPage

The three auth screens of an application in one file, on a bare `AppShell` (no navigation):
sign in (`LoginForm`, the redirect providers first), signed out (a sentence and
"Sign in again") and change password (three password Fields). A centred column of 26rem with
the imprint link and the app's version under the card, each only when given. Outside livewire (login-and-session).

## When to use it

- Every application with its own sign-in; one route per screen.
- The flow behind it: [Login and session](../../patterns/login-and-session.md).

## Use something else when

- Only the card: [LoginForm](../../ui/blocks/LoginForm/LoginForm.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `LoginPage.vue`, `actions.ts`, `messages.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `AppShell`, `Page`, `PageHeader`, `Card`, `Banner`, `Button`, `Field`, `Input`, `LoginForm` | when their props show up here | what the composed pieces do |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| the cards of its blocks, `patterns/` guide named below, the laws in `laws` | when composing | shape, reasons, review questions |

Do not load:

| Skip | Why |
|------|-----|
| `LoginPage.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `state` | `login \| loggedOut \| changePassword` | `login` | the screen; one route per state |
| `login` | `(credentials: LoginCredentials) => Promise<LoginAnswer \| void>` | required | `session.login` plus the navigation to `safeRedirect(route.query.redirect)` (see `LoginForm`, `ui/session.md`) |
| `providers` | `LoginProvider[]` | `[]` | the redirect logins, hrefs from `session.loginHref` |
| `layout` | `password \| sso` | `password` | `sso`: providers first, the password form behind a link |
| `change` | `(passwords: { currentPassword, newPassword }) => Promise<void>` | none | throws an `ApiError` whose `fields` show at the Fields; anything else shows as a sentence under the button (`errorText`); without it there is no change-password screen and `state="changePassword"` shows the sign-in |
| `loginRoute` | `RouteLocationRaw` | `{ name: 'auth.login' }` | where "Sign in again" goes |
| `forgot` | `RouteLocationRaw \| undefined` | none | where "Forgot password?" leads: an address as a string, a route as an object. Without it no such link |
| `imprint` | `RouteLocationRaw \| undefined` | none | the same for "Imprint" under the card |
| `ended` | `boolean` | `false` | the session ended by itself: the sign-in says so under its title. The starter's `onSignedOut` sends `?ended=1` |
| `version` | `string \| undefined` | none | small, under the card |

## Slots

| Slot | Content |
|------|---------|
| `logo` | the app's logo in the top bar; the app name (`auth.app`) by default |
| `after` | under the sign-in form (state `login` only): `DevLogin` in development builds, as `templates/project/LoginRoute.vue` does |
| `aside` | the half beside the form from 64rem up (a `BrandPanel`, `patterns/choosing-a-look.md`); the top bar goes there, so the panel carries the brand. Narrower screens show the bar and no panel |

## Agent

`data-page` follows the state: `auth.login`, `auth.loggedOut`, `auth.changePassword`. Actions in
`actions.ts`: `login` (LoginForm's submit), `loginSso` (each provider button, an `<a>` to
`<prefix>/login?return_to=`, `data-provider` names it) and `changePassword` (the submit). They are declared for `app-map.json` and
never bound: drive mode treats an unbound action as mutating and pauses on its button (D52), so
the user signs in and changes the password themselves. Field names: `identifier`, `password`,
`code`; `currentPassword`, `newPassword`, `confirmPassword`.

## Layout

The page's h1 is the `PageHeader` with `ui-visually-hidden`: `LoginForm` carries its own visible
title ("Sign in"), and a second visible heading saying the same would stack two titles. The other
two screens follow the same shape so the three look alike: hidden h1, Card with the visible title.

## Messages

`messages.ts` holds every string under `auth.*` in `en` and `de`, including `auth.app` (the app
name). Mounted with `useI18n({ useScope: 'global', messages })`, the convention of every page
recipe: one `t` for the page's keys and the `ui.*` keys.

## When copying

1. `node copy.mjs LoginPage` writes it to `src/pages/LoginPage/`; `node copy.mjs start <look> --livewire` has it wired already.
2. Set `auth.app`; pass `forgot` and `imprint` once those pages exist (`loginProps` in `router.ts`).
3. Routes, one per state: `templates/project/router.ts` has them, with `login`, `providers` and
   `public: true` meta, wired to `src/session.ts`. Pass `version` from the build
   (`import.meta.env.VITE_APP_VERSION`).
4. `change` is the app's own call (govengers/auth has no change-password route; the app's
   password reset or a livewire mutation). An app without one passes no `change` and declares no
   `changePassword` route; the starter does so.

## Gotchas

- The new password needs 12 characters (`minlength`, native validation); the repeat is checked
  on the page before `change` runs. Change both in the project's policy.
- A successful change clears the three fields and says so under the button; navigate in `change`
  when the app wants to leave the screen instead.
- Never show the server's reason for a failed sign-in; `login` throws one sentence for every
  wrong-credentials case (LoginForm card).
