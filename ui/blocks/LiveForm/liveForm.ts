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
import { stillWaiting } from '../../focus'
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
   * Sends the touched fields; true when saved (or nothing to save), false when another record stands here by then. It does
   * not send over an open conflict that is shown in the <form> (that of LiveChanges, or the one given), and a refusal
   * puts the focus on the first wrong field, unless somebody types on elsewhere. What they typed meanwhile is not saved: ask `dirty` before the form goes away.
   */
  save(form?: HTMLFormElement | null): Promise<boolean>
  /** Drops every edit: the fields take the server's values again. The answer brings the edits back. */
  reset(): () => void
  /** The user left the field: its error clears when the value differs from the refused one, once no pointer is down. */
  settle(name: string): void
  retry(): void
  /** Who asks before unsaved edits are lost: DetailForm puts its Dialog here, without it the browser asks. */
  leave: ShallowRef<LeaveQuestion | undefined>
  /** Where the conflicts are asked about: LiveChanges puts its <form> here. Without it `save()` cannot stop for them. */
  asks: ShallowRef<(() => HTMLFormElement | null) | undefined>
}

const json = (value: unknown): string | undefined => JSON.stringify(value)

export function useLiveForm<Params extends object, Item, Patch extends object>(options: UseLiveFormOptions<Params, Item, Patch>): LiveFormState<Item, Patch> {
  const pick = options.pick ?? ((item: Item) => ({ ...item }) as unknown as Patch)
  const connection = useLiveConnection(options.connection)
  const live = useLive(options.target, options.params, { connection })
  /** The read still says what the last record was: nothing of it stands here, or is typed in, under the next one's name. */
  const behind = ref(false)
  const item = computed(() => (behind.value ? undefined : live.data.value))
  const loading = computed(() => live.loading.value || (behind.value && live.error.value === undefined))

  const fields = reactive({}) as Patch
  const values = fields as Record<string, unknown>
  /** The server value (as JSON) each field was last filled with. */
  const base = reactive<Record<string, string | undefined>>({})
  /** What a push brought for a field the person was editing, and who did it: open until the two agree or the person decides. */
  const contested = reactive(new Map<string, { theirs: string | undefined; by: string | undefined }>())
  const errors = reactive<Record<string, string>>({})
  /** Per refused field the value (as JSON) it held when the refused save was sent; an error is about that value. */
  let refused: Record<string, string | undefined> = {}
  const saving = ref(false)
  const saveError = shallowRef<ApiError | NetworkError>()
  /** What was sent for each field while a save is on its way (as JSON). */
  let going: Record<string, string | undefined> = {}
  /** The patch on its way or failed, so a retry of the same patch keeps its Idempotency-Key. */
  let prepared: { key: string; call: PreparedCall<Patch> } | undefined
  /** Counts the records: an answer about the last one says nothing about this one. */
  let record = 0

  const server = computed(() => (item.value === undefined ? undefined : (pick(item.value) as Record<string, unknown>)))
  const parse = (value: string | undefined): unknown => (value === undefined ? undefined : JSON.parse(value))
  /** What the server holds, as far as this form has seen it. A field that says something else is touched, also one that somebody put back to what it once was. */
  const known = (name: string): string | undefined => (contested.has(name) ? contested.get(name)!.theirs : base[name])
  const touched = computed(() => Object.keys(base).filter((name) => json(values[name]) !== known(name)))
  const conflicts = computed((): LiveConflict[] => {
    // While it is on its way the server may hold it in other words already (trimmed): no second person.
    if (saving.value) return []
    return touched.value.filter((name) => contested.has(name)).map((name) => ({ name, theirs: parse(known(name)), by: contested.get(name)!.by }))
  })
  const changes = computed((): LiveChange[] => {
    const open = new Set(conflicts.value.map(({ name }) => name))
    return touched.value.filter((name) => !open.has(name)).map((name) => ({ name, was: parse(base[name]) }))
  })
  const changedBy = (): string | undefined => (item.value === undefined ? undefined : options.by?.(item.value) ?? undefined)
  const pushed = shallowRef<readonly string[]>([])
  const saved = ref<number>()

  function fill(name: string, value: unknown): void {
    values[name] = value === undefined ? undefined : structuredClone(value)
    base[name] = json(value)
    contested.delete(name)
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
  /** The person wrote what the other one did, and left it at that: no question any more, whatever they write next. */
  function agree(name: string): void {
    if (contested.has(name) && json(values[name]) === known(name)) keep(name)
  }
  function settle(name: string): void {
    agree(name)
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
      const theirs = json(value)
      // What the person has just sent comes back while they type on: theirs is what stands there now, also when it is the old text again.
      const typedOn = name in going && mine !== going[name]
      if (typedOn && theirs === going[name]) {
        base[name] = theirs
        contested.delete(name)
        continue
      }
      if (name in base && (typedOn || mine !== known(name)) && mine !== theirs) {
        // Whoever changes something else of the record later is not the one who changed this.
        if (theirs === base[name]) contested.delete(name)
        else if (theirs !== contested.get(name)?.theirs) contested.set(name, { theirs, by: changedBy() })
        continue
      }
      if (name in base && mine !== theirs) changed.push(name)
      fill(name, value)
      settle(name)
    }
    if (changed.length > 0) pushed.value = changed
  }, { immediate: true })

  // Another record: every field refills from it, nothing of the last one is kept. At once, before the read asks for it.
  watch(() => json(toValue(options.params)), () => {
    record += 1
    behind.value = true
    going = {}
    for (const name of Object.keys(base)) delete base[name]
    for (const name of Object.keys(values)) delete values[name]
    contested.clear()
    clearErrors()
    saved.value = undefined
    prepared = undefined
    running = undefined
    saving.value = false
  }, { flush: 'sync' })
  watch([live.data, live.stale], ([data, stale], [before]) => { if (!stale || data !== before) behind.value = false }, { flush: 'sync' })

  function take(name: string): void {
    fill(name, parse(known(name)))
    settle(name)
  }
  function keep(name: string): void {
    base[name] = known(name)
    contested.delete(name)
  }

  /** One at a time: a second press, or Ctrl and S while it runs, gets the same answer. */
  let running: Promise<boolean> | undefined
  function save(form?: HTMLFormElement | null): Promise<boolean> {
    if (running) return running
    const mine: Promise<boolean> = settleAndSend(form).finally(() => { if (running === mine) running = undefined })
    running = mine
    return mine
  }
  async function settleAndSend(given?: HTMLFormElement | null): Promise<boolean> {
    // An own button that names no form: the questions stand in one all the same.
    const form = given ?? asks.value?.()
    for (const name of [...contested.keys()]) agree(name)
    const open = form?.querySelector<HTMLElement>('[data-conflict]')
    if (form && open) {
      ask(form, open)
      return false
    }
    const about = record
    const waits = stillWaiting()
    const refusal = await send()
    const waiting = waits()
    if (refusal && form && about === record) {
      // A refused field that is not on the screen cannot say it.
      if (Object.keys(errors).some((name) => !controlOf(form, name))) saveError.value = refusal
      await nextTick()
      // Whoever types on somewhere else is not pulled away: the bar names the field.
      if (waiting) form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
    // Of a record that is not here any more nobody waits to hear it.
    return refusal === undefined && about === record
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
    const about = record
    /** What the server held and what every field said when the patch went out; a push or the person may change it meanwhile. */
    const before = Object.fromEntries(Object.keys(base).map((name) => [name, known(name)]))
    const held = Object.fromEntries(Object.keys(values).map((name) => [name, json(values[name])]))
    // The same edit over another value is another call: under its old key the server would answer it with the first one, and change nothing.
    const key = JSON.stringify([params, patch, names.map(known)])
    prepared = prepared?.key === key ? prepared : { key, call: prepareCall(options.call, patch) }
    const { body, idempotencyKey } = prepared.call
    saving.value = true
    going = Object.fromEntries(names.map((name) => [name, held[name]]))
    clearErrors()
    try {
      // What follows from it elsewhere on the page is the person's own change.
      await own(() => connection.value.call(options.call, params, body, { idempotencyKey }))
      if (about !== record) return undefined
      prepared = undefined
      for (const name of names) {
        contested.delete(name)
        // Its push may have been here before the answer: then the field shows what the server keeps, unless somebody typed on.
        const kept = server.value ? json(server.value[name]) : before[name]
        const untouched = json(values[name]) === held[name]
        base[name] = kept === before[name] ? held[name] : kept
        if (untouched && base[name] !== held[name]) fill(name, parse(base[name]))
      }
      saved.value = now().getTime()
      return undefined
    } catch (failure) {
      if (about !== record) return failure as ApiError | NetworkError
      const fieldErrors = failure instanceof ApiError ? failure.fields : {}
      const failed = Object.keys(fieldErrors)
      // An error is about what was sent: somebody has put the field right while the call ran, or a push
      // has filled it anew, and it does not hold any more what was refused.
      for (const name of failed) if (json(values[name]) === held[name]) {
        errors[name] = fieldErrors[name]!
        refused[name] = held[name]
      }
      // A refusal the form's fields explain shows at those fields only: one failure per screen.
      if (failed.length === 0 || failed.some((name) => !(name in base) || !(name in errors))) saveError.value = failure as ApiError | NetworkError
      return failure as ApiError | NetworkError
    } finally {
      if (about === record) {
        saving.value = false
        going = {}
      }
    }
  }

  function reset(): () => void {
    const about = record
    const mine = touched.value.map((name) => ({ name, value: json(values[name]), from: base[name], other: contested.get(name) }))
    for (const name of Object.keys(base)) fill(name, parse(known(name)))
    clearErrors()
    prepared = undefined
    return () => {
      // Another record by now: the edits were not about it.
      if (about !== record) return
      for (const { name, value, from, other } of mine) {
        const theirs = known(name)
        values[name] = parse(value)
        // What a colleague had changed, or has changed since, is a question again and not overwritten.
        if (theirs === from) continue
        base[name] = from
        contested.set(name, theirs === other?.theirs ? other! : { theirs, by: changedBy() })
      }
    }
  }

  const dirty = computed(() => touched.value.length > 0)
  // Put back field by field: a failure about what is not to be saved any more is no news.
  watch(dirty, (edited) => { if (!edited && !saving.value) saveError.value = undefined })
  const savedAt = computed(() => (dirty.value ? undefined : saved.value))
  const leave = shallowRef<LeaveQuestion>()
  const asks = shallowRef<() => HTMLFormElement | null>()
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
    form, fields, errors, saving, saveError, touched, dirty, changes, conflicts, take, keep, pushed, savedAt, save, reset, settle, leave, asks, item, loading,
    error: live.error,
    retry: live.retry,
  }
}
