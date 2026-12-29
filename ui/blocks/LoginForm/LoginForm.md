---
name: LoginForm
tier: block
group: Accounts
line: Sign-in card: the company login first, then password, then the code of the second factor
intent: [sign in, two-factor, sso button, oidc login, login form, log in, password login, user name or email, 2fa code, backup code, one-time code, github login, sso first, caps lock, forgot password, last used]
uses: [Card, Banner, Button, Field, Input, Icon, submit]
livewire: false
status: ready
laws: [parkinsons-law, hicks-law]
---

# LoginForm

The sign-in card against govengers/auth (D57). The redirect providers (OIDC, GitHub) stand first, a
line "or", then user name or email and password. The code of the second factor is a step of its own:
who is signing in, one field with a dash for every digit that is still to come, a way over a backup
code, a way back. What is wrong stands at its field, in a line that is kept free for it, so a refusal
moves nothing; what is no field's fault (locked, offline, too many tries) stands under the button.
`layout="sso"` hides the password behind a button.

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
| `LoginForm.vue`, `LoginCode.vue`, `login.ts` | to use it: skim; to change it: read | the card, the second step, the codes and their sentences |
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
| `login` | `(credentials: LoginCredentials) => Promise<LoginAnswer \| void>` | required | answers `{ challenge }` for a second step; throws an error, whose `code` or `status` becomes a sentence (below) |
| `title` | `string \| undefined` | `ui.signIn` | the second step has its own |
| `notice` | `string \| undefined` | none | under the title: why somebody stands here ("You were signed out after 8 hours.") |
| `providers` | `LoginProvider[]` | `[]` | `{ name, label, href, icon? }`; `href` from `session.loginHref(provider, redirect)` |
| `layout` | `password \| sso` | `password` | `sso`: the first provider is the primary button, "Sign in with a password" reveals the form |
| `forgot` | `RouteLocationRaw \| undefined` | none | where "Forgot password?" under the password leads: an address as a string, a route as an object. A route takes what was typed as the name along in the history entry (`history.state.identifier`), never in the address. Without it there is no link |
| `initial` | `{ identifier?: string; password?: string }` | none | stands in the fields already: the name of the last visit, the account of a sample. Read once |
| `autofocus` | `boolean` | `false` | the first empty field gets the focus: for a page that is only this form. Never on a touch screen, never when something else has the focus |

`LoginCredentials` (exported): `{ identifier, password, code?, backupCode? }`; `code` and
`backupCode` only in the second step. `LoginAnswer` (exported): `{ challenge?: 'totp' |
'totp_setup', digits?: 6 | 8 }`, govengers/auth's challenge names; `totp` opens the code step, `digits` says how long the code is (6), `totp_setup`
shows `ui.totpSetupRequired`: a sentence and no way on, so the app's `login` goes to its enrolment screen instead (see "With livewire").
`LoginProvider` is exported too.

| `code` of the error | Where it shows | Then |
|---------------------|----------------|------|
| `invalid_credentials` | at the password | the password is selected, typing replaces it |
| `invalid_totp_code` | at the code, for a backup code in words of its own | the code is selected |
| `no_pending_login` | under the button | back at the first step |
| `account_locked`, any other 401 or 403 | under the button | |
| `rate_limited`, no answer, a broken server | under the button, the sentences of `errorText` (`ui/submit.ts`) | |

## Slots

| Slot | Content |
|------|---------|
| `logo` | above the title |
| `provider-icon` | `{ provider }`: a company's own mark, in place of the provider's `icon` |
| `footer` | under the first step: links (ask for an account); 44 px high for a finger |

## Events

None. `login` does the work; navigate from inside it once it succeeded.

## Keys

| Key | What |
|-----|------|
| `Enter` | in a field: sends the form |
| any key in the password | "Caps Lock is on." shows under the field while it is |

## Motion

The second step comes from its side, going back from the other (`.ui-turn`, `--ui-duration`). A
refusal stands in the line under the password, beside "Forgot password?", and in the second step in place of
the hint: the button stays where it was. It stays until the next answer is there, also while the next password
is typed, but not for another name; the same sentence a second time is read out again (`role="status"`).

## With livewire

None: a pair serves one identity, which exists only after the login. The session module ends
the pair before the request and builds the next one after it (`ui/session.md`):

```ts
async function login(credentials: LoginCredentials) {
  const answer = await session.login(credentials)
  // Two-factor is a must and not set up yet: that is a screen of your own, over POST {prefix}/totp/setup.
  if (answer.challenge === 'totp_setup') return void await router.push({ name: 'auth.twoFactor' })
  if (answer.challenge === undefined) await router.replace(safeRedirect(route.query.redirect))
  return answer
}
```

## Texts

`ui.signIn`, `ui.signInWith`, `ui.loginLast`, `ui.orSignInWith`, `ui.usePassword`, `ui.identifier`,
`ui.password`, `ui.loginForgot`; second step `ui.loginCode`, `ui.loginAs`,
`ui.loginNotYou`, `ui.verificationCode(Hint)`, `ui.codeDigits`, `ui.backupCode(Hint)`,
`ui.useBackupCode`, `ui.useAuthenticator`; refusals `ui.wrongCredentials`, `ui.wrongCode`, `ui.wrongBackupCode`,
`ui.loginExpired`, `ui.loginLocked`, `ui.loginRefused`, `ui.totpSetupRequired`.

## Agent

Fields `identifier`, `password` and, in the second step, `code`. Submit is `data-action="login"`;
each provider button is `data-action="loginSso"` with `data-provider="<name>"`. A refusal is
`role="alert"`, at its field or in the Banner under the button.

## Gotchas

- govengers/auth has no "remember me": the session lives `MaximumAge` from the login, so the
  form offers none (D57). The `ui.rememberMe` key stays for copies made before.
- The identifier field is plain text (`autocomplete="username"`): govengers/auth accepts a user
  name or an email, whichever its options enable.
- Password managers: a real form with `username` and `current-password`; what they write without
  an event is read when the form is sent, and the code step carries the user name, hidden.
- The card is 26rem wide and never wider than its place; the page centres it.
- The line under the password holds one sentence beside the link. A longer one of your own breaks into the room
  below it (one more line fits); after that the button goes down.
- A code is taken as it was copied ("123 456", "123-456"). It is one input, the dashes are drawn, and a digit
  too many adds nothing. Pasted or filled in as a whole it is sent at once; typed, the person decides. A backup
  code has no pattern.
- govengers/auth does not say how long its codes are. Where its `TOTP.Digits` is 8 your `login` does, or nobody gets
  in: `return { ...answer, digits: 8 }`.
- The second step belongs to the name and password that were sent, not to what stands in the fields by then.
  While a code is checked, "Not you?", the way over a backup code and another code wait.
- While a password is checked, name and password can be read and not changed: whoever is signed in then is the one who stands there.
- One way in at a time: the providers wait while a password is checked, "Sign in" while a provider opens.
- "Last chosen" is one key in `localStorage`, `ui.login-last`, with the provider's `name`; a sign-in
  with the password removes it. It shows only where there is more than one way in.
- A pressed provider stays busy for 10 s, or until the page comes back.
- Do not show the server's reason for a failed login; govengers/auth answers one code for every
  wrong-credentials case and the form keeps it that way.
