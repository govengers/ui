---
name: LiveForm
tier: block
group: Input
line: State of an edit form over a live record that saves only touched fields
intent: [useLiveForm, dirty form, unsaved changes, edit conflict, leave guard, live form, edit form state, touched fields, save only changed fields, patch form, form field errors, warn before leaving]
uses: [Field]
livewire: true
status: ready
laws: [peak-end-rule, postels-law, teslers-law, zeigarnik-effect]
---

# LiveForm

`useLiveForm` in `liveForm.ts`, a composable, not a component: the state of an edit form over
one live record (D33). Save sends only the touched fields. A push refills only the untouched
ones; a touched field keeps the user's text. Field errors come from `ApiError.fields`, and a
retried save keeps its Idempotency-Key. While the form is dirty, leaving the page asks first
(`useLeaveGuard`, D96). Render it with `DetailForm` or with your own Field stack.

## When to use it

- Several people can change the record: untouched fields follow, touched ones stay and are named as
  conflicts.
- The page draws the fields itself and still wants errors, saving and the question before leaving.

## Use something else when

- The usual card with Cancel and Save: [DetailForm](../DetailForm/DetailForm.md), which draws this
  state.
- A record that does not exist yet: [Building a form](../../../patterns/building-a-form.md).
- A task in several steps: [Stepper](../Stepper/Stepper.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `liveForm.ts`, `leaveGuard.ts` | to use it: skim; to change it: read | the behaviour |
| `ui/tokens.css` | only when changing the look | the tokens it reads |
| `@/api/runtime`, `@/api/vue` types named under "With livewire" | when wiring it | the descriptor props |

Do not load:

| Skip | Why |
|------|-----|
| `LiveForm.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |


## Props

None: a composable. Its options:

| Option | Type | Default | Notes |
|--------|------|---------|-------|
| `target` | `LiveTarget<Params, Item>` | required | the live read of the record, `live['customers.item']` |
| `params` | `MaybeRefOrGetter<Params>` | required | `{ id }`; a ref or getter is followed, another record refills every field |
| `call` | `MutationTarget<Params, Patch, unknown>` | required | the update (PATCH), `calls.updateCustomer`; same parameters as the read |
| `pick` | `(item: Item) => Patch` | every field | the fields the form edits; give it, so `id` and `createdAt` stay out of `fields` |
| `connection` | `MaybeRefOrGetter<LiveConnection>` | the provided pair's | |
| `leaveGuard` | `boolean` | `true` | calls `useLeaveGuard(dirty)`; `false` for a form whose edits may be dropped, and for a form that saves on change (a switch that saves at once), which would ask during its own save |

## Returns (`LiveFormState<Item, Patch>`)

| Key | Type | Notes |
|-----|------|-------|
| `fields` | `Patch` (reactive) | the editable copy: `v-model="fields.name"` |
| `item` | `ShallowRef<Item \| undefined>` | the record as the server has it now |
| `loading` | `ComputedRef<boolean>` | no record and no read error: the skeleton condition |
| `error` | `ShallowRef<ApiError \| NetworkError \| undefined>` | the read's error; `retry()` |
| `saving` | `Ref<boolean>` | |
| `saveError` | `ShallowRef<ApiError \| NetworkError \| undefined>` | a failure no field explains |
| `errors` | `Record<string, string>` (reactive) | `ApiError.fields` by the server's field name: `:error="errors.email"` |
| `touched` | `ComputedRef<string[]>` | fields whose value differs from the server value they were filled with |
| `dirty` | `ComputedRef<boolean>` | `touched` is not empty |
| `conflicts` | `ComputedRef<string[]>` | touched fields the server changed since the user started editing them |
| `save()` | `Promise<boolean>` | sends `touched` only; with nothing touched it makes no call and answers true |
| `reset()` | `void` | every field takes the server's value, errors clear |
| `settle(name)` | `void` | the user left field `name`: its error clears when the value differs from the one it held when the refused save went out, once no pointer is down; `DetailForm` calls it on `focusout` |
| `retry()` | `void` | subscribes the read again |

`useLeaveGuard(dirty: Ref<boolean>)` in `leaveGuard.ts` is the guard on its own, for a form
state that is not a LiveForm. While `dirty` it asks `window.confirm(t('ui.leaveUnsaved'))` before
a navigation to another path (`router.beforeEach`) and holds the browser's prompt on a page unload
(`beforeunload`); both go when the calling component's scope ends.

## Slots

None.

## Events

None; `save()` answers whether it saved.

## With livewire

```ts
const { fields, errors, saving, save } = useLiveForm({
  target: live['customers.item'], params: () => ({ id: route.params.id as string }), call: calls.updateCustomer,
  pick: (customer): UpdateCustomer => ({ name: customer.name, email: customer.email }),
})
```

- The read is `useLive`; the save is `connection.call(call, params, patch, { idempotencyKey })`
  with the patch made once by `prepareCall`. The same patch saved again, after a `NetworkError`,
  sends the same key, so the server runs it once. A new patch gets a new key.
- A refusal with `fields` lands in `errors`. When every refused field is a form field, `saveError`
  stays empty, because the fields already show the failure. A refusal naming a field the form
  does not have also goes to `saveError`, and so does any other failure.

## Messages

`ui.leaveUnsaved`.

## Agent

The composable has no DOM. The page names each control after its field (`name="email"`) and the
submit `data-action` after the call (`updateCustomer`); `DetailForm` does that for the button.

## Gotchas

- A conflict is a hint, never an overwrite. A touched field keeps the user's text when a push
  changes it, and `conflicts` names it; show a hint (`DetailForm` does in its action bar, or
  `:hint` on the Field). Saving then overwrites the server's value with the user's.
- Touched means "differs from the server value it was filled with", not "was typed in". Typing a
  field back to its old value untouches it, and a push that agrees with the user's text ends the
  edit.
- `fields` is filled from the record, so it is empty until `item` arrives. Render the controls
  under `v-if="item"` or behind `loading`, like `DetailForm`.
- `fields` is not watched: nothing rebuilds it except a push of an untouched field and
  `reset()`. Never assign the whole record into it; set fields one by one.
- A field's error clears when the user leaves it with another value than the refused one; a
  custom Field stack calls `settle(name)` on blur (`@focusout` on the form, the control's `name`).
  `settle` waits until no pointer is down, then one task: the error line going away moves what is
  under it, and a press on Save that took the focus away would end its click on nothing. Never
  clear an error yourself on blur. Every error clears on the next `save()` or `reset()`; none
  clears while the user types.
- An error is about the value the server refused. A push that changes an untouched refused field
  clears its error, also while the save is still on its way.
- The leave guard lives as long as the form state, not as long as the card that shows it: a page
  that keeps its state across tabs keeps the guard, and so does a page a `KeepAlive` caches. A
  query-only navigation (a tab, a filter) does not ask; two dirty forms on one page ask twice; the
  unload prompt is unreliable on iOS Safari. Without a component or a router (a model test) there
  is no guard.
- A leave the app forces must not be cancellable half way. A page that leaves after it discarded
  the record (delete, archive) calls `reset()` first, else the guard asks about edits to a record
  that is gone. An action that ends something and then leaves (a logout) navigates first and acts
  only when the navigation went through, else Cancel keeps the user on a page whose session ended.
