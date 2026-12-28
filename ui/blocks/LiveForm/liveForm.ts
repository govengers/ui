// useLiveForm: an edit form over one live record (D33). `fields` is the editable copy; a field
// whose value differs from the server value it was last filled with is touched. A push refills
// only untouched fields. A touched field that somebody else changed too keeps the person's text and
// becomes a conflict: LiveChanges shows both values at the field, take() or keep() settles it.
// save() sends only the touched fields; the same patch sent again (a retry after a NetworkError)
// keeps its Idempotency-Key. While the form is dirty, leaving the page asks first (useLeaveGuard, D96).
import { computed, nextTick, reactive, ref, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref, type ShallowRef } from 'vue'
import { ApiError, prepareCall, type LiveConnection, type LiveTarget, type MutationTarget, type NetworkError, type PreparedCall } from '@/api/runtime'
import { useLive, useLiveConnection } from '@/api/vue'
import { now } from '../../now'
import { own } from '../../changed'
import { afterPress } from '../../Field/validity'
import { controlOf, goTo } from './controls'
import { useLeaveGuard, type LeaveQuestion } from './leaveGuard'

export interface UseLiveFormOptions<Params extends object, Item, Patch extends object> {
  /** The live read of the record, e.g. `live['customers.item']`. */
  target: LiveTarget<Params, Item>
  /** The parameters of the read and the call, `{ id }` for an item; a ref or getter is followed. */
  params: MaybeRefOrGetter<Params>
  /** The update mutation (a PATCH): its body is the touched fields. */
  call: MutationTarget<Params, Patch, unknown>
  /** The fields the form edits, taken from the record; default every field of it. */
  pick?: ((item: Item) => Patch) | undefined
  /** Who changed the record last, from the record itself ("Mirela Popescu"): a conflict then names the person. */
  by?: ((item: Item) => string | null | undefined) | undefined
  /** The connection; default the provided pair's (livePlugin). */
  connection?: MaybeRefOrGetter<LiveConnection> | undefined
  /**
   * Ask before a navigation or an unload drops unsaved edits (useLeaveGuard); default true. A form
   * that saves on change (a switch) passes false: a leave during that save loses nothing.
   */
  leaveGuard?: boolean | undefined
}

/** A field that the person and somebody else have both changed. */
export interface LiveConflict {
  name: string
  /** What the server holds now; the person's own value is still in `fields`. */
  theirs: unknown
  by: string | undefined
}

/** A field that only the person has changed. */
export interface LiveChange {
  name: string
  /** What stood there: the server's value. */
  was: unknown
}

export interface LiveFormState<Item, Patch extends object> {
  /** For the <form>: `v-bind="form"`. It saves, puts the focus on the first wrong field and stops at an open conflict. */
  form: { onSubmit: (event: Event) => void; onFocusout: (event: Event) => void }
  /** The editable copy: bind the controls to it (`v-model="fields.name"`). */
  fields: Patch
  /** The record as the server has it now. */
  item: Readonly<ShallowRef<Item | undefined>>
  /** No record yet and no read error: show a skeleton. */
  loading: ComputedRef<boolean>
  /** The read's error; retry() subscribes again. */
  error: Readonly<ShallowRef<ApiError | NetworkError | undefined>>
  saving: Readonly<Ref<boolean>>
  /** The save's failure that no field explains (a network error, a refusal without fields). */
  saveError: Readonly<ShallowRef<ApiError | NetworkError | undefined>>
  /** The save's field errors, by the field name the server sent (ApiError.fields). */
  errors: Record<string, string>
  /** The fields the user changed and has not saved. */
  touched: ComputedRef<string[]>
  dirty: ComputedRef<boolean>
  /** The touched fields that nobody else has changed, with what stood there: LiveChanges shows it beside the label. */
  changes: ComputedRef<LiveChange[]>
  /** Touched fields the server changed since the user started editing them: LiveChanges shows them. */
  conflicts: ComputedRef<LiveConflict[]>
  /** The server's value goes into the field, and there is nothing left to save there: settles a conflict, takes one change back. */
  take(name: string): void
  /** Settles it with the person's own value: the next save sends it. */
  keep(name: string): void
  /** The untouched fields the last push has changed: LiveChanges tints them for a moment. */
  pushed: Readonly<ShallowRef<readonly string[]>>
  /** When the last save went through, in ms; nothing before the first one and while something is changed. */
  savedAt: Readonly<Ref<number | undefined>>
  /**
   * Sends the touched fields; true when saved (or nothing to save). With the <form> it does not send
   * over an open conflict that is shown in it, and a refusal puts the focus on the first wrong field.
   */
  save(form?: HTMLFormElement | null): Promise<boolean>
  /** Drops every edit: the fields take the server's values again. The answer brings the edits back. */
  reset(): () => void
  /** The user left the field: its error clears when the value differs from the refused one, once no pointer is down. */
  settle(name: string): void
  retry(): void
  /** Who asks before unsaved edits are lost: DetailForm puts its Dialog here, without it the browser asks. */
  leave: ShallowRef<LeaveQuestion | undefined>
}

const json = (value: unknown): string | undefined => JSON.stringify(value)

export function useLiveForm<Params extends object, Item, Patch extends object>(options: UseLiveFormOptions<Params, Item, Patch>): LiveFormState<Item, Patch> {
  const pick = options.pick ?? ((item: Item) => ({ ...item }) as unknown as Patch)
  const connection = useLiveConnection(options.connection)
  const live = useLive(options.target, options.params, { connection })

  const fields = reactive({}) as Patch
  const values = fields as Record<string, unknown>
  /** The server value (as JSON) each field was last filled with; a field that differs is touched. */
  const base = reactive<Record<string, string | undefined>>({})
  const errors = reactive<Record<string, string>>({})
  /** Per refused field the value (as JSON) it held when the refused save was sent; an error is about that value. */
  let refused: Record<string, string | undefined> = {}
  const saving = ref(false)
  const saveError = shallowRef<ApiError | NetworkError>()
  /** The patch on its way or failed, so a retry of the same patch keeps its Idempotency-Key. */
  let prepared: { key: string; call: PreparedCall<Patch> } | undefined

  const server = computed(() => (live.data.value === undefined ? undefined : (pick(live.data.value) as Record<string, unknown>)))
  const touched = computed(() => Object.keys(base).filter((name) => json(values[name]) !== base[name]))
  const conflicts = computed((): LiveConflict[] => {
    const theirs = server.value
    // While it is on its way the server may hold it in other words already (trimmed): no second person.
    if (theirs === undefined || saving.value) return []
    const by = live.data.value === undefined ? undefined : options.by?.(live.data.value) ?? undefined
    return touched.value.filter((name) => json(theirs[name]) !== base[name]).map((name) => ({ name, theirs: theirs[name], by }))
  })
  const changes = computed((): LiveChange[] => {
    const contested = new Set(conflicts.value.map(({ name }) => name))
    return touched.value.filter((name) => !contested.has(name)).map((name) => ({ name, was: base[name] === undefined ? undefined : JSON.parse(base[name]) }))
  })
  const pushed = shallowRef<readonly string[]>([])
  const saved = ref<number>()

  function fill(name: string, value: unknown): void {
    values[name] = value === undefined ? undefined : structuredClone(value)
    base[name] = json(value)
  }

  function clearErrors(): void {
    for (const name of Object.keys(errors)) delete errors[name]
    refused = {}
    saveError.value = undefined
  }

  /** Drops the error of a field that no longer holds the value the server refused. */
  function dropStale(name: string): void {
    if (name in errors && json(values[name]) !== refused[name]) delete errors[name]
  }

  // An error line that goes away moves everything under it: not before the press that took the focus
  // out of the field has landed (D96).
  const settling = new Set<string>()
  const settleWaiting = (): void => {
    for (const name of settling) dropStale(name)
    settling.clear()
  }
  function settle(name: string): void {
    if (!(name in errors)) return
    settling.add(name)
    afterPress(settleWaiting)
  }

  // A push refills the untouched fields; a touched one keeps the user's text unless the server
  // now agrees with it, which ends the edit. A refilled field's error goes with the refused value.
  watch(server, (next) => {
    if (next === undefined) return
    const changed: string[] = []
    for (const [name, value] of Object.entries(next)) {
      const mine = json(values[name])
      if (name in base && mine !== base[name] && mine !== json(value)) continue
      if (name in base && mine !== json(value)) changed.push(name)
      fill(name, value)
      settle(name)
    }
    if (changed.length > 0) pushed.value = changed
  }, { immediate: true })

  // Another record: every field refills from it, nothing of the last one is kept.
  watch(() => json(toValue(options.params)), () => {
    for (const name of Object.keys(base)) delete base[name]
    clearErrors()
    saved.value = undefined
    prepared = undefined
  })

  function take(name: string): void {
    fill(name, server.value?.[name])
    settle(name)
  }
  function keep(name: string): void {
    base[name] = json(server.value?.[name])
  }

  /** One at a time: a second press, or Ctrl and S while it runs, gets the same answer. */
  let running: Promise<boolean> | undefined
  function save(form?: HTMLFormElement | null): Promise<boolean> {
    return (running ??= settleAndSend(form).finally(() => (running = undefined)))
  }
  async function settleAndSend(form?: HTMLFormElement | null): Promise<boolean> {
    const open = form?.querySelector<HTMLElement>('[data-conflict]')
    if (form && open) {
      ask(form, open)
      return false
    }
    const refusal = await send()
    if (refusal && form) {
      // A refused field that is not on the screen cannot say it.
      if (Object.keys(errors).some((name) => !controlOf(form, name))) saveError.value = refusal
      await nextTick()
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
    return refusal === undefined
  }

  /** Nothing is sent, and the press has to show why: the page goes to the field and its question lights up, also for a pointer. */
  function ask(form: HTMLFormElement, conflict: HTMLElement): void {
    goTo(form, conflict.dataset['conflict']!)
    delete conflict.dataset['asked']
    void conflict.offsetWidth // Asked a second time, it lights up a second time.
    conflict.dataset['asked'] = ''
    conflict.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }

  /** Answers why it did not go through. */
  async function send(): Promise<ApiError | NetworkError | undefined> {
    const names = touched.value
    if (names.length === 0) return undefined
    const params = toValue(options.params)
    const patch = JSON.parse(json(Object.fromEntries(names.map((name) => [name, values[name]]))) ?? '{}') as Patch
    const sent = patch as Record<string, unknown>
    /** What every untouched field held when the patch went out; a push may change it meanwhile. */
    const held = { ...base }
    const key = JSON.stringify([params, patch])
    prepared = prepared?.key === key ? prepared : { key, call: prepareCall(options.call, patch) }
    const { body, idempotencyKey } = prepared.call
    saving.value = true
    clearErrors()
    try {
      // What follows from it elsewhere on the page is the person's own change.
      await own(() => connection.value.call(options.call, params, body, { idempotencyKey }))
      prepared = undefined
      for (const name of names) {
        base[name] = json(sent[name])
        // Its push may have been here before the answer: then the field shows what the server keeps.
        const kept = server.value?.[name]
        if (json(kept) !== held[name] && json(values[name]) === base[name]) fill(name, kept)
      }
      saved.value = now().getTime()
      return undefined
    } catch (failure) {
      const fieldErrors = failure instanceof ApiError ? failure.fields : {}
      Object.assign(errors, fieldErrors)
      const failed = Object.keys(fieldErrors)
      // What was sent, not what the field holds now: the user may have typed on while the call ran.
      // A refused field outside the patch was untouched, so it held its server value; a push
      // that changed it during the call leaves no error about the value that is gone.
      for (const name of failed) refused[name] = name in sent ? json(sent[name]) : held[name]
      for (const name of failed) if (!(name in sent)) dropStale(name)
      // A refusal the form's fields explain shows at those fields only: one failure per screen.
      if (failed.length === 0 || failed.some((name) => !(name in base))) saveError.value = failure as ApiError | NetworkError
      return failure as ApiError | NetworkError
    } finally {
      saving.value = false
    }
  }

  function reset(): () => void {
    const record = json(toValue(options.params))
    const mine = touched.value.map((name) => [name, json(values[name])] as const)
    if (server.value !== undefined) for (const [name, value] of Object.entries(server.value)) fill(name, value)
    clearErrors()
    prepared = undefined
    return () => {
      // Another record by now: the edits were not about it.
      if (json(toValue(options.params)) !== record) return
      for (const [name, value] of mine) values[name] = value === undefined ? undefined : JSON.parse(value)
    }
  }

  const dirty = computed(() => touched.value.length > 0)
  const savedAt = computed(() => (dirty.value ? undefined : saved.value))
  const leave = shallowRef<LeaveQuestion>()
  if (options.leaveGuard !== false) useLeaveGuard(dirty, leave)

  const form = {
    onSubmit: (event: Event): void => {
      event.preventDefault()
      void save(event.currentTarget as HTMLFormElement)
    },
    onFocusout: (event: Event): void => {
      const { name } = event.target as Partial<HTMLInputElement>
      if (name) settle(name)
    },
  }

  return {
    form, fields, errors, saving, saveError, touched, dirty, changes, conflicts, take, keep, pushed, savedAt, save, reset, settle, leave,
    item: live.data,
    loading: live.loading,
    error: live.error,
    retry: live.retry,
  }
}
