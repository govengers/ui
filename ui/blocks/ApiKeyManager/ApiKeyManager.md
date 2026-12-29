---
name: ApiKeyManager
tier: block
group: Accounts
line: A person's API keys, a secret shown once, a new one in place of one that ends, and revoke
intent: [api tokens, personal access tokens, api keys, create api key, revoke key, machine access, agent access, key scopes, key expiry, rotate key, replace key]
uses: [Badge, Banner, Button, Checkbox, CopyButton, Dialog, EmptyState, Field, Icon, Input, Kbd, Select, Skeleton, changed, focus, format, now, rows, submit, failure]
livewire: true
status: ready
laws: [peak-end-rule, cognitive-load]
---

# ApiKeyManager

The signed-in user's API keys over livewire (D60): a live list with the name and the non-secret start of
the key, what it may do in words, when it was used last and until when it works. Keys that end within
7 days stand first, expired ones last, each with a mark and beside it "Replace": the same dialog with the
name, the rights and the span of the old key filled in. "New API key" (name, what it may do, expiry)
shows the secret once, with what was made beside it; revoke asks first, with the name and the start of the key and the minute of its last use. The same list
on a phone, without a second layout. Fits govengers/auth's issued keys (`<prefix>_<id>.<secret>`,
scopes as permissions, optional expiry, last use); the app declares the three livewire operations.

## When to use it

- Scripts and agents use the API with a person's rights; the keys stand on that person's settings.

## Use something else when

- A person signs in: [LoginForm](../LoginForm/LoginForm.md).
- One value to copy: [CopyButton](../../CopyButton/CopyButton.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ApiKeyManager.vue`, `ApiKeyCreate.vue`, `apiKeys.ts` | to use it: skim; to change it: read | the behaviour |
| the cards of `Badge`, `Banner`, `Button`, `Checkbox`, `CopyButton`, `Dialog`, `EmptyState`, `Field`, `Icon`, `Input`, `Kbd`, `Select`, `Skeleton`, `format` | when their props show up here | what the composed pieces do |
| `ui/tokens.md` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `ApiKeyManager.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `target` | `LiveTarget<never, ListResponse<ApiKeyRow>>` | required | the caller's keys, read whole (`live.apiKeys`) |
| `create` | `MutationTarget<NoParameters, { name, scopes, expiresAt }, { secret }>` | required | answers the row plus `secret`: with its `id` the new row is tinted once, its `expiresAt` and `scopes` stand beside the secret. Without them what was asked for stands there |
| `revoke` | `MutationTarget<{ id }, undefined, unknown>` | required | |
| `scopes` | `ApiKeyScope[]` | required | `{ value: 'tasks:read', label, description? }`; unknown scopes on a row show as their text. More than three get a box above them for all |
| `expiryDays` | `number[]` | `[90, 30, 365, 0]` | the choices, first preselected; `0` is never |
| `title` | `string` | `ui.apiKeys` | over the list; one of your own where a tab above it is called "API keys" already |

`ApiKeyRow` (exported from `apiKeys.ts`): `{ id, name, prefix, scopes, expiresAt, lastUsedAt,
createdAt }`, times as RFC 3339 strings or `null`.

## With livewire

```go
// The app's registry: the owner is the identity in the context, never a parameter.
livewire.NewResource("apiKeys", ...)            // Scope: owner = identity's user; no secret column
livewire.NewMutation("createApiKey", POST /api-keys)   // store.Issue; answers the row + secret; no Upserts effect
livewire.NewMutation("revokeApiKey", DELETE /api-keys/{id}) // Removes("apiKeys")
```

- `createApiKey` must not declare an `upserts` effect on `apiKeys`: the runtime would put its
  answer (with the secret) into every live list until the next push. The push of the insert
  brings the row without it.
- A key cannot manage keys: mount the three operations behind a check that refuses API-key
  identities (the session only), or an agent with a key mints itself more.
- Scopes cap the owner's permissions; offer only scopes the owner holds.

## Keys

| Key | What |
|-----|------|
| `Enter` | in the name: creates the key |
| `Escape` | closes the form (it asks when something was typed) and the question; the secret only once it was copied |

After Create the focus is on "Copy key", which leads until the key was copied; then "Done" does. After
Revoke it is on the next key.

## Motion

The new key's row is tinted once when the dialog is gone. A key the person revoked fades and the rest
closes up (`ui-list`); what another tab or another program did just is there.

## Texts

`ui.apiKeys`, `ui.newApiKey`, `ui.noApiKeys(Hint)`, `ui.keysFailed`, `ui.keyName(Hint)`, `ui.keyMay`,
`ui.keyMayAll`, `ui.keyMayMissing`, `ui.keyMayNothing`, `ui.expires`, `ui.inDays`, `ui.never`, `ui.keyUntil`,
`ui.keyForever`, `ui.createKey`, `ui.newKeySecret`, `ui.secretOnce`, `ui.copyKey`, `ui.copyByKeys`, `ui.copyByFinger`,
`ui.replace`, `ui.replaceKey`, `ui.replaceKeyUntil`, `ui.replaceKeyLate`, `ui.replaceKeyLess`,
`ui.closeUncopied`, `ui.lastUsedAge`, `ui.neverUsed`, `ui.expiresOn`, `ui.expiresAge`, `ui.expiresNever`,
`ui.expiredOn`, `ui.revoke`, `ui.revokeNamed`, `ui.revokeKey`, `ui.revokeHint`, `ui.removeKey(Hint)`, `ui.keyGone`.

## Agent

"New API key" opens the dialog, "Replace <name>" the same one filled in; its submit is `data-action="createApiKey"` (the `create`
descriptor's name). Each row's Revoke and the confirmation are `data-action="revokeApiKey"`,
the row button with `data-key="<id>"` and the name "Revoke <name>" ("Remove <name>" for an expired
key; of two keys of one name the start of the key stands behind it). Fields: `name`, `scopes`, `expiresAt`. Never bound:
drive mode pauses on both (D52); an agent never creates its own credentials.

## Gotchas

- The secret lives only in the dialog's state; closing it forgets it, and so does a new connection
  (another identity: logout, user switch, impersonation) or the end of the current one (a 4401 while
  `/auth/me` cannot be read keeps the ended pair), which also closes both dialogs (`forgetWhenGone`).
  A create that answers after either is dropped. Nothing writes it to storage. While the
  closed dialog fades out it keeps the secret's layout and its height with the box emptied, not the form (D94).
- "Replace" makes a second key and leaves the first alone: the old one works until its date and time, which stand in the form and
  again beside the secret, so the program that uses it is never without a key. It needs nothing from the server but `create`. A right of the old key that
  `scopes` does not offer any more is said under the boxes. The expiry is the choice nearest to the old span.
- No rename and no "last used from": govengers/auth keeps neither. The keys of everybody, for an administrator, are
  a [ListPage](../../../pages/ListPage/ListPage.md) over the store's `ListAll` and `RevokeAny`, not this block.
- The secret stands in an `<output>` and not in a field: no `value` attribute in the page, no password
  manager asks to keep it. One press selects the whole key; copying it by hand counts as copied, also after
  the clipboard refused.
- Until it was copied the way out is called "Close without copying"; afterwards it is "Done".
- A refused clipboard selects the key and says under it how to copy it, with keys or with a finger, until the next press.
- A key that somebody else revoked while the question was open: the question says so and can only be closed. So does the
  dialog of a new key whose secret still stands there: the secret goes.
- Of two keys of one name the question names the start of the key, too.
- A name has 100 characters at most; a longer one is refused and not cut. A right that `scopes` stops offering while the
  dialog is open is taken off the request.
- A key without anything it may do is refused before the call, together with a missing name.
- Expiry is computed on the client from the chosen days (`expiresAtFor`); the server validates
  it like any other input and may cap it.
- In a look whose cards carry their title in a margin (`--ui-card-title: beside`) the title and its Button stand there, and
  the keys beside them: give it `--ui-content-max` and the margin, as SettingsPage does, and the keys keep their columns.
- The list is read whole and put in order on the client (`inOrder`): a user has a handful. The marks
  follow the clock (`useNow`) without a push.
