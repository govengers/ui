---
name: LoginForm
tier: block
group: Accounts
line: Sign-in card with password, OIDC or GitHub, and a second factor
intent: [sign in, two-factor, sso button, oidc login, login form, log in, password login, user name or email, 2fa code, backup code, one-time code, github login, sso first]
uses: [Card, Banner, Button, Field, Input]
livewire: false
status: ready
laws: [parkinsons-law, hicks-law]
---

# LoginForm

The sign-in card against govengers/auth (D57): user name or email and password, the redirect
providers (OIDC, GitHub) as buttons from a prop, and the TOTP step with a switch to a backup
code. `layout="sso"` puts the providers first and the password form behind a link. The page
passes `login` (the session module's `login` plus the navigation); a refusal with a known
govengers/auth `code` shows as its own sentence. Centre it with the `LoginPage` recipe.

## When to use it

- The sign-in of an application that uses govengers/auth.
- `layout="sso"` where most people come through a provider.

## Use something else when

- The whole screen, signed out and change password included:
  [LoginPage](../../../pages/LoginPage/LoginPage.md).
- Test users in development: [DevLogin](../DevLogin/DevLogin.md).
- A form of your own over the same calls: [session](../../session.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `LoginForm.vue` | to use it: skim; to change it: read | the behaviour |
| the cards of `Card`, `Banner`, `Button`, `Field`, `Input` | when their props show up here | what the composed pieces do |
| `ui/session.md` | wiring `login` and `providers` | where both come from |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `LoginForm.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `login` | `(credentials: LoginCredentials) => Promise<LoginAnswer \| void>` | required | answers `{ challenge }` for a second step; throws an error, with a `code` below its sentence shows, else its `message` |
| `title` | `string \| undefined` | `ui.signIn` | |
| `providers` | `LoginProvider[]` | `[]` | `{ name, label, href }`; `href` from `session.loginHref(provider, redirect)` |
| `layout` | `password \| sso` | `password` | `sso`: providers as primary buttons, "Sign in with a password" reveals the form |

`LoginCredentials` (exported): `{ identifier, password, code?, backupCode? }`; `code` and
`backupCode` only in the second step. `LoginAnswer` (exported): `{ challenge?: 'totp' |
'totp_setup' }`, govengers/auth's challenge names; `totp` opens the code step, `totp_setup`
shows `ui.totpSetupRequired` (the app's `login` routes to its enrolment screen instead).
`LoginProvider` is exported too.

Codes shown as sentences: `invalid_credentials`, `invalid_totp_code`, `no_pending_login` (also
returns to the first step).

## Slots

| Slot | Content |
|------|---------|
| `logo` | above the title |
| `footer` | under the form: links (forgot password, sign up) |

## Events

None. `login` does the work; navigate from inside it once it succeeded.

## With livewire

None: a pair serves one identity, which exists only after the login. The session module ends
the pair before the request and builds the next one after it (`ui/session.md`):

```ts
async function login(credentials: LoginCredentials) {
  const answer = await session.login(credentials)
  if (answer.challenge === undefined) await router.replace(safeRedirect(route.query.redirect))
  return answer
}
```

## Agent

Fields `identifier`, `password` and, in the second step, `code`. Submit is `data-action="login"`;
each provider button is `data-action="loginSso"` with `data-provider="<name>"`. The error
Banner is `role="alert"`.

## Gotchas

- govengers/auth has no "remember me": the session lives `MaximumAge` from the login, so the
  form offers none (D57). The `ui.rememberMe` key stays for copies made before.
- The identifier field is plain text (`autocomplete="username"`): govengers/auth accepts a user
  name or an email, whichever its options enable.
- The TOTP code must match `[0-9]{6,8}` (govengers/auth's `TOTP.Digits` is 6 or 8); a backup
  code has no pattern.
- There is no way back from the code step; a page that wants one remounts the form (`:key`).
- Do not show the server's reason for a failed login; govengers/auth answers one code for every
  wrong-credentials case and the form keeps it that way.
