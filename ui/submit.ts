// submit: one call behind a form or a button. It runs once, says that it runs, and when it fails says
// why in a sentence for a person: at the field that was refused, or beside the button. The browser's
// own bubbles stay out of it: its checks are used, the words are ours and stand in the Field.
import { nextTick, onScopeDispose, reactive, readonly, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from './changed'
import { rememberFocus, stillWaiting, unfold } from './focus'
import { afterPress, fieldText, held, isDue, saidLater, validityText, type Control, type Translate } from './Field/validity'

export interface Submission {
  /** For the <form>: `v-bind="form"`. Its fields are found by their `name`. */
  form: { novalidate: true; onSubmit: (event: Event) => void; onInput: (event: Event) => void; onChange: (event: Event) => void; onFocusout: (event: Event) => void; onUiFieldUpdated: (event: Event) => void }
  /** The same for a button without a form: `@click="submit"`. True when it went through. */
  submit: () => Promise<boolean>
  /** It runs: the Button's `loading`, the Dialog's `busy`. A second press meanwhile does nothing. */
  busy: Readonly<Ref<boolean>>
  /** True for a moment after it went through: the Button's `done`, a tick in its place. */
  done: Readonly<Ref<boolean>>
  /** What went wrong, for beside the button; empty while nothing did, or while the fields say it. */
  error: Readonly<Ref<string>>
  /** What is wrong with a field, by its `name`: the Field's `error`. */
  errors: Readonly<Record<string, string>>
  /** Starts anew, for a dialog that opens again: forgets what went wrong, and a call still running answers nobody any more (its signal aborts). */
  clear: () => void
}

export { fieldText, validityText, type Translate }

/** How long `done` stays, in ms: long enough to be seen, over before the next press is meant. */
const doneFor = 1500

/**
 * For a call that makes something new: `make` prepares it, and the same content sent again after no answer gets
 * what was prepared then, its Idempotency-Key and its id. The first one may have arrived: "try again" must not
 * make a second.
 */
export type Once = <Content, Made>(content: Content, make: (content: Content) => Made) => Made

/**
 * `send` does the whole job and rejects when it failed; what follows from success (closing, going on)
 * belongs at its end. `signal` aborts when the component goes, and on `clear`.
 */
export function useSubmit(send: (signal: AbortSignal, once: Once) => Promise<unknown>): Submission {
  const { t } = useI18n()
  const busy = ref(false)
  const done = ref(false)
  const error = ref('')
  // Without a prototype: a field may be called "constructor".
  const errors = reactive(Object.create(null) as Record<string, string>)
  /** What each refused field held when it was refused: its error is about that. */
  const refused = new Map<string, string>()
  /** Those that the browser refused, not the server. */
  const found = new Set<string>()
  /** The call on its way: nobody waits for its answer once this is aborted. */
  let current: AbortController | undefined
  let running: Promise<boolean> | undefined
  /** What was prepared and has no answer yet, by its content. */
  const unanswered = new Map<string, unknown>()
  /** Somebody has gone on in the form while the call runs. A field that only writes its value anew does not count. */
  let edited = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function refuse(name: string, sentence: string, control: Control | undefined): void {
    errors[name] = sentence
    if (control) refused.set(name, held(control))
  }
  /** The browser's own checks. */
  function find(control: Control): void {
    refuse(control.name, validityText(control, t), control)
    found.add(control.name)
  }
  function forget(name: string): void {
    delete errors[name]
    refused.delete(name)
    found.delete(name)
  }
  function wipe(): void {
    clearTimeout(timer)
    done.value = false
    error.value = ''
    for (const name of Object.keys(errors)) forget(name)
  }
  function clear(): void {
    current?.abort()
    current = running = undefined
    unanswered.clear()
    busy.value = false
    wipe()
  }

  async function run(form: HTMLFormElement | null): Promise<boolean> {
    wipe()
    const controls = form ? controlsOf(form) : []
    for (const control of controls) if (!(control.name in errors) && !control.validity.valid) find(control)
    if (Object.keys(errors).length > 0) {
      await toFirst(form)
      return false
    }
    const mine = (current = new AbortController())
    const { signal } = mine
    const back = rememberFocus()
    const waits = stillWaiting()
    let waiting = false
    const sent = new Map(controls.map((control) => [control.name, held(control)]))
    edited = false
    /** What this call asked for: an answer is about that, and says nothing of another one that got none. */
    const asked = new Set<string>()
    const once: Once = <Content, Made>(content: Content, make: (content: Content) => Made): Made => {
      // Let go of: what it still prepares is not what the next one sends.
      if (signal.aborted) return make(content)
      const key = JSON.stringify(content)
      asked.add(key)
      if (!unanswered.has(key)) unanswered.set(key, make(content))
      return unanswered.get(key) as Made
    }
    // A button in it may write a field without a word: "the rest of 89.00" beside an amount.
    const press = ({ target }: Event): void => { if ((target as Element).closest?.('button:not([type="submit"])')) edited = true }
    form?.addEventListener('click', press)
    /** Nothing listens any more, also when `send` never comes back. */
    const deaf = (): void => {
      waits()
      form?.removeEventListener('click', press)
    }
    signal.addEventListener('abort', deaf, { once: true })
    busy.value = true
    try {
      await own(() => send(signal, once))
      // Let go of by `clear`: whoever has begun anew is not told that this went through. The page that closed with its success is.
      if (signal.aborted) return current === mine
      unanswered.clear()
      done.value = true
      timer = setTimeout(() => (done.value = false), doneFor)
      return true
    } catch (failure) {
      // Nobody is there any more, or the person stopped it: no failure.
      if (signal.aborted || (failure as Error | null)?.name === 'AbortError') return false
      if (!isTemporary(failure)) for (const key of asked) unanswered.delete(key)
      waiting = waits()
      const fields = fieldsOf(failure)
      // As they are now: one may have gone meanwhile, and what is not there says nothing. One that is only
      // locked while the call runs is there: whoever waits for the end of `busy` finds it refused already.
      const there = form ? controlsOf(form, sent) : []
      for (const [name, raw] of Object.entries(fields)) {
        const control = there.find((each) => each.name === name)
        // Put right while the call ran: the field does not hold any more what was refused.
        if (!control || !edited || held(control) === sent.get(name)) refuse(name, fieldText(raw, t), control)
      }
      // A field that is not on the screen cannot say it, nor one that holds something else by now; and
      // whoever has gone on to another one is not looking at it.
      const shown = Object.keys(fields).filter((name) => refused.has(name))
      const seen = waiting || there.some((control) => control === document.activeElement && refused.has(control.name))
      if (shown.length === 0 || shown.length < Object.keys(fields).length || !seen) error.value = errorText(failure, t)
      return false
    } finally {
      deaf()
      if (!signal.aborted) {
        current = undefined
        busy.value = false
        await nextTick()
        // Only what was lost: a control that went, or was disabled, while the call ran.
        if (!(waiting && await toFirst(form))) {
          nameUnseen(form)
          back()
        }
      }
    }
  }

  /** The refused fields, in the order of the page. */
  const wrongIn = (form: HTMLFormElement | null): Control[] => (form ? controlsOf(form) : []).filter((control) => control.name in errors)
  /** In a part that is not shown nobody would see what is wrong: each of them is named beside the button. */
  function nameUnseen(form: HTMLFormElement | null): Control[] {
    const unseen = wrongIn(form).filter((control) => control.checkVisibility?.() === false)
    const named = new Map(unseen.map((control) => [control.name, `${labelOf(control)}: ${errors[control.name]}`]))
    if (named.size > 0) error.value = [...named.values()].join(' ')
    return unseen
  }

  /** The focus goes to the first refused field. */
  async function toFirst(form: HTMLFormElement | null): Promise<boolean> {
    await nextTick()
    const wrong = wrongIn(form)
    const [first, ...rest] = wrong
    if (!first) return false
    // Folded away it could not take the focus, and nobody would see why nothing happened.
    unfold(first)
    const unseen = nameUnseen(form)
    const target = unseen.includes(first) ? wrong.find((control) => !unseen.includes(control)) ?? first : first
    // Of radios the one that is on: that is the answer that was refused.
    ;(rest.find((control) => control.name === target.name && control.type === 'radio' && (control as HTMLInputElement).checked) ?? target).focus()
    return true
  }

  function start(form: HTMLFormElement | null): Promise<boolean> {
    if (running) return running
    const mine: Promise<boolean> = run(form).finally(() => { if (running === mine) running = undefined })
    return (running = mine)
  }

  onScopeDispose(() => {
    current?.abort()
    clearTimeout(timer)
  })
  /** What the browser found is right again, or wrong in another way: said while typing, as a Field does it. A name that is half typed is not wrong yet, and a refusal of the server stays. */
  function onInput(event: Event): void {
    edited = true
    const control = event.target as Control
    if (!found.has(control.name)) return
    if (control.validity.valid || saidLater(control)) forget(control.name)
    else errors[control.name] = validityText(control, t)
  }
  /** A Field holds another value, and no key was pressed for it: chosen from a list, or set by the page. */
  function onUpdate({ currentTarget }: Event): void {
    const controls = controlsOf(currentTarget as HTMLFormElement)
    for (const name of [...found]) if (controls.every((control) => control.name !== name || control.validity.valid)) forget(name)
  }
  function onLeave(event: Event): void {
    const control = event.target as Control
    if (!control.form || control.form !== event.currentTarget) return
    const changed = event.type === 'change'
    // A control that says only at the end that it holds something else.
    if (changed) edited = true
    if (changed) void nextTick(() => afterPress(() => others(control)))
    if (!controlsOf(control.form).includes(control)) return
    afterPress(() => leave(control, changed))
  }
  /** One control may change what others hold, as the box for all of a CheckboxGroup: what those were refused for is gone then. */
  function others({ form, name }: Control): void {
    for (const control of form ? controlsOf(form) : []) if (control.name !== name && refused.has(control.name) && held(control) !== refused.get(control.name)) forget(control.name)
  }
  /** An error about what the field no longer holds goes; what cannot be right is said now and not only at the end. */
  function leave(control: Control, changed: boolean): void {
    const { name } = control
    if (name in errors && held(control) === refused.get(name)) return
    if (!control.validity.valid && (name in errors || isDue(control, changed))) find(control)
    else forget(name)
  }

  return {
    form: {
      novalidate: true,
      onSubmit: (event) => {
        // The form of a dialog that stands inside this one comes by here, too.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        void start(event.currentTarget as HTMLFormElement)
      },
      onInput,
      onChange: onLeave,
      onFocusout: onLeave,
      onUiFieldUpdated: onUpdate,
    },
    submit: () => start(null),
    busy: readonly(busy),
    done: readonly(done),
    error: readonly(error),
    errors: readonly(errors),
    clear,
  }
}

/** What the page calls it, without the star of a required one. */
const labelOf = (control: Control): string => (control.labels?.[0]?.firstElementChild ?? control.labels?.[0])?.textContent?.trim() || control.getAttribute('aria-label') || control.name

/** The named controls of a form that take part in it, in the order of the page; of those in `also` the ones that only wait for the answer, disabled or read-only, too. */
function controlsOf(form: HTMLFormElement, also?: ReadonlyMap<string, unknown>): Control[] {
  // Not those of a dialog that stands inside: closed, nobody could correct what is wrong there.
  const dialog = form.closest('dialog')
  return ([...form.elements] as Control[]).filter((element) => element.name && (element.willValidate || (also?.has(element.name) && element.matches(':disabled, [readonly]'))) && element.type !== 'submit' && element.type !== 'button' && element.closest('dialog') === dialog)
}

/** The refused fields of a failure (`fields` of livewire's ApiError, or of any error shaped like it). */
function fieldsOf(failure: unknown): Record<string, string> {
  const fields = (failure as { fields?: unknown } | null)?.fields
  if (typeof fields !== 'object' || fields === null) return {}
  return Object.fromEntries(Object.entries(fields).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

const ofCode: Readonly<Record<string, string>> = {
  unauthenticated: 'ui.errorSession', forbidden: 'ui.errorForbidden', forbidden_field: 'ui.errorForbidden', not_found: 'ui.errorGone',
  conflict: 'ui.errorConflict', in_progress: 'ui.errorRunning', rate_limited: 'ui.errorTooMany', internal: 'ui.errorServer',
}
const ofStatus: Readonly<Record<number, string>> = {
  401: 'ui.errorSession', 403: 'ui.errorForbidden', 404: 'ui.errorGone', 409: 'ui.errorConflict', 410: 'ui.errorGone', 413: 'ui.errorTooLarge', 429: 'ui.errorTooMany',
}

/**
 * Any failure as a sentence for a person: what happened and what to do. A server that wrote one itself
 * ("Juniper AG still has 3 open orders.") is quoted; codes, stack traces and "Failed to fetch" never.
 */
export function errorText(failure: unknown, t: Translate): string {
  const { name, code, status, message } = (typeof failure === 'object' && failure !== null ? failure : {}) as { name?: unknown; code?: unknown; status?: unknown; message?: unknown }
  const answered = typeof status === 'number' && status > 0
  // A fetch that got no answer is a TypeError, with other words in every browser; so is a mistake in the code.
  const unanswered = name === 'NetworkError' || name === 'EndedError' || name === 'TimeoutError' || (failure instanceof TypeError && /fetch|network|load failed/i.test(failure.message))
  if (!answered && unanswered) return t(navigator.onLine === false ? 'ui.errorOffline' : 'ui.errorNoAnswer')
  // It begins like a sentence, also with a number or in a script without capitals; "conflict: row locked" does not. An exception by its name, or with
  // the lines it came through, is none, whatever its first letter.
  if (answered && status < 500 && typeof message === 'string' && !/^\w*(?:Error|Exception|panic):|\n\s+at /.test(message) && /^["“„«¿¡]?[\p{Lu}\p{Lo}\p{N}]\S*\s.*[.!?]["”“»]?$/su.test(message)) return message
  const known = typeof code === 'string' ? ofCode[code] : undefined
  if (known) return t(known)
  if (!answered) return t('ui.errorUnknown')
  return t(ofStatus[status] ?? (status < 500 ? 'ui.errorInput' : 'ui.errorServer'))
}

/** Whether the same call may go through a moment later: no answer, a broken server, too many tries, or the first one still runs there. A refusal stays one. */
export function isTemporary(failure: unknown): boolean {
  const { status, code } = (failure ?? {}) as { status?: unknown; code?: unknown }
  return code === 'in_progress' || typeof status !== 'number' || status === 0 || status === 408 || status === 429 || status >= 500
}
