---
name: LoginPage
tier: page
group: Pages
line: Sign-in, forgot, change password and signed out, alone or beside the brand
intent: [logout, session expired, authentication, login page, sign in page, logout page, logged out, signed out, change password, forgot password, reset password, sso login, authentication screen]
uses: [Page, PageHeader, Card, Banner, Button, Field, Input, LoginForm, submit, focus, agent]
livewire: false
status: ready
laws: [pareto-principle, jakobs-law]
---

# LoginPage

The screens of an application nobody is signed in to, outside its shell: sign in, forgot password,
change password, signed out. One card, one primary button, a little over the middle of the page, with
the brand beside it (`BrandPanel` in `aside`) or the name above it.

## When to use it

- Every application with its own sign-in; one route per screen.
- The flow behind it: [Login and session](../../patterns/login-and-session.md).

## Use something else when

- Only the card: [LoginForm](../../ui/blocks/LoginForm/LoginForm.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `LoginPage.vue`, `actions.ts`, `messages.ts` | always, when you copy it | the frame, what an agent may do, every word |
| `ForgotPassword.vue`, `ChangePassword.vue` | you use that screen | one screen, one file |
| the cards of `LoginForm`, `BrandPanel` | when their props show up here | the form and its refusals; the drawing of the look |

Do not load:

| Skip | Why |
|------|-----|
| `LoginPage.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

```vue
<LoginPage :name="company" :login="login" :next="next" :forgot="{ name: 'auth.forgot' }" :imprint="{ name: 'imprint' }" :version="version">
  <template #aside="{ shape }"><BrandPanel :shape="shape" :name="company" :line="t('auth.line')" /></template>
</LoginPage>
```

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `state` | `login \| loggedOut \| forgotPassword \| changePassword` | `login` | the screen; one route per state |
| `name` | `string` | `auth.app` | the application's name, over the form and in the heading |
| `login` | `(credentials: LoginCredentials) => Promise<LoginAnswer \| void>` | required | `session.login` plus the navigation to `safeRedirect(route.query.redirect)` (see `LoginForm`, `ui/session.md`) |
| `providers` | `LoginProvider[]` | `[]` | the redirect logins, hrefs from `session.loginHref` |
| `layout` | `password \| sso` | `password` | `sso`: providers first, the password form behind a button |
| `initial` | `{ identifier?: string; password?: string }` | none | stands in the fields already: the name of the last visit, the account of a sample. `forgotPassword` takes an address from it, unless somebody else was typed at the sign-in or the field was emptied there |
| `next` | `string` | none | the name of the page somebody wanted: "After that you go on to Orders." |
| `ended` | `boolean` | `false` | the session ended by itself: the sign-in says so under its title, with `next` where it leads. The starter's `onSignedOut` sends `?ended=1` |
| `notice` | `string` | none | a sentence of your own in that place |
| `reset` | `(email: string) => Promise<void>` | none | sends the link. Resolve for an address nobody has, too. Without it `forgotPassword` shows the sign-in |
| `change` | `(passwords: { currentPassword, newPassword }) => Promise<void>` | none | throws an `ApiError` whose `fields` show at the Fields; anything else shows as a sentence under the button (`errorText`). Without it `changePassword` shows the sign-in |
| `loginRoute` | `RouteLocationRaw` | `{ name: 'auth.login' }` | where "Sign in again" and "Back to sign-in" go. Give it the query of the address (`?redirect=`), or the page somebody wanted is lost on the way over "Forgot password?" |
| `home` | `RouteLocationRaw` | `/` | where "Continue" goes once the password is changed |
| `forgot` | `RouteLocationRaw` | none | where "Forgot password?" leads: an address as a string, a route as an object, with the query as above. With a route, an email typed as the name stands in that screen already; a string is a plain link and brings nothing along. Without it no such link |
| `imprint` | `RouteLocationRaw` | none | the same for "Imprint" at the foot: with the query, too, and its way back brings it here again |
| `version` | `string` | none | small, at the foot |
| `changelog` | `RouteLocationRaw` | none | where the version leads: the release notes |

## Slots

| Slot | Content |
|------|---------|
| `aside` | `{ shape }`: a `BrandPanel` that carries the name (`patterns/choosing-a-look.md`). It is asked for twice: `panel` beside the form from 56rem of the page on, `band` over it below that; the other one is not shown |
| `logo` | the logo in place of the name over the form; with an `aside` it belongs into the panel |
| `after` | under the card in every state: `DevLogin` in development builds, as `templates/project/LoginRoute.vue` does |

## Agent

`data-page` follows the state: `auth.login`, `auth.loggedOut`, `auth.forgotPassword`,
`auth.changePassword`. Actions in `actions.ts`: `login` (LoginForm's submit), `loginSso` (each provider
button, `data-provider` names it), `requestPasswordReset` and `changePassword` (their submits). They are
declared for `app-map.json` and never bound: drive mode treats an unbound action as mutating and pauses on
its button (D52), so the person signs in and changes the password alone. Field names: `identifier`,
`password`, `code`; `email`; `currentPassword`, `newPassword`.

## When copying

1. `node copy.mjs LoginPage` writes it to `src/pages/LoginPage/`; `node copy.mjs start <look> --livewire` has it wired already.
2. Pass `name`, the same as over the shell (`start --name` has set both), or set `auth.app`; pass `forgot` and `imprint` once those pages exist (`loginProps` in `router.ts`).
3. Routes, one per state: `templates/project/router.ts` has them, with `login`, `providers` and
   `public: true` meta, wired to `src/session.ts`. Pass `version` from the build
   (`import.meta.env.VITE_APP_VERSION`).
4. `reset` and `change` are the app's own calls (govengers/auth has neither route). An app without one
   passes none and declares no such route; the starter does so.
5. `// REPLACE:` in `LoginPage.vue`: the languages at the foot. A list of one shows none.

## Gotchas

- The h1 is a `PageHeader` with `ui-visually-hidden`: the card carries the visible title, and two titles
  that say the same would stand on top of each other.
- The card keeps its place from the top, and a refusal has its line in the form already (LoginForm card): nothing moves.
- The card is no pane beside others: where a look lays its cards edge to edge (`--ui-page-blocks: touch`) it keeps its margin
  and loses its box, because the half it stands in is the pane.
- The new password is asked for once and can be looked at; 12 characters at least (`minlength`). Change
  both in the project's policy.
- A look decides how the brand and the form share the width (`--ui-sign-in-columns`) and what the small print stands on
  (`--ui-strip`).
- A form that is done is replaced by what comes next, whose title takes the focus and is read out. Emptied fields would read as wrong ones.
- `login` may answer after somebody has gone on to "Forgot password?", and also after they came back: an attempt ends with the screen it
  was made on, before it changes the session or navigates (`SignIn.vue` of the starter sample does).
- Never show the server's reason for a failed sign-in; `login` throws one sentence for every
  wrong-credentials case (LoginForm card).
- `BrandPanel`'s `note` is for the panel; a band on a phone has room for the name and the sentence. What helps somebody
  who cannot get in is needed there too: give it to `after` as well, and hide it from 56rem of the container `login-page` on.
