// submit: one call behind a form or a button. It runs once, says that it runs, and when it fails says
// why in a sentence for a person: at the field that was refused, or beside the button. The browser's
// own bubbles stay out of it: its checks are used, the words are ours and stand in the Field.
import { nextTick, onMounted, onScopeDispose, reactive, readonly, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from './changed'
import { rememberFocus } from './focus'

export interface Submission {
  /** For the <form>: `v-bind="form"`. Its fields are found by their `name`. */
  form: { novalidate: true; onSubmit: (event: Event) => void; onChange: (event: Event) => void; onFocusout: (event: Event) => void }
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
  /** Forgets what went wrong: a dialog that opens again. */
  clear: () => void
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
/** How long `done` stays, in ms: long enough to be seen, over before the next press is meant. */
const doneFor = 1500

export type Translate = (key: string, named?: Record<string, unknown>) => string

/**
 * `send` does the whole job and rejects when it failed; what follows from success (closing, going on)
 * belongs at its end. `signal` aborts when the component goes.
 */
export function useSubmit(send: (signal: AbortSignal) => Promise<unknown>): Submission {
  const { t } = useI18n()
  const busy = ref(false)
  const done = ref(false)
  const error = ref('')
  const errors = reactive<Record<string, string>>({})
  /** What each refused field held when it was refused: its error is about that. */
  const refused = new Map<string, string>()
  const gone = new AbortController()
  let running: Promise<boolean> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function refuse(name: string, sentence: string, control: Control | undefined): void {
    errors[name] = sentence
    if (control) refused.set(name, held(control))
  }
  function forget(name: string): void {
    delete errors[name]
    refused.delete(name)
  }
  function clear(): void {
    clearTimeout(timer)
    done.value = false
    error.value = ''
    for (const name of Object.keys(errors)) forget(name)
  }

  async function run(form: HTMLFormElement | null): Promise<boolean> {
    clear()
    const controls = form ? controlsOf(form) : []
    for (const control of controls) if (!(control.name in errors) && !control.validity.valid) refuse(control.name, validityText(control, t), control)
    if (Object.keys(errors).length > 0) {
      await toFirst(controls)
      return false
    }
    const back = rememberFocus()
    busy.value = true
    try {
      await own(() => send(gone.signal))
      if (gone.signal.aborted) return true
      done.value = true
      timer = setTimeout(() => (done.value = false), doneFor)
      return true
    } catch (failure) {
      // Nobody is there any more, or the person stopped it: no failure.
      if (gone.signal.aborted || (failure as Error | null)?.name === 'AbortError') return false
      const fields = fieldsOf(failure)
      for (const [name, raw] of Object.entries(fields)) refuse(name, fieldText(raw, t), controls.find((control) => control.name === name))
      // A field that is not on the screen cannot say it.
      const shown = Object.keys(fields).filter((name) => refused.has(name))
      if (shown.length === 0 || shown.length < Object.keys(fields).length) error.value = errorText(failure, t)
      return false
    } finally {
      busy.value = false
      if (!gone.signal.aborted) {
        await nextTick()
        // Only what was lost: a control that went, or was disabled, while the call ran.
        if (!await toFirst(controls)) back()
      }
    }
  }

  /** The focus goes to the first refused field, in the order of the page. */
  async function toFirst(controls: readonly Control[]): Promise<boolean> {
    await nextTick()
    const first = controls.find((control) => control.name in errors)
    first?.focus()
    return first !== undefined
  }

  function start(form: HTMLFormElement | null): Promise<boolean> {
    running ??= run(form).finally(() => (running = undefined))
    return running
  }

  // An error line that goes moves what stands under it. While a pointer is down (the press that left
  // the field), it waits until the click has hit what it was meant for (D96).
  let pressing = false
  const press = (event: PointerEvent): void => void (pressing = event.type === 'pointerdown')
  onMounted(() => {
    for (const type of ['pointerdown', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, press, true)
  })
  onScopeDispose(() => {
    gone.abort()
    clearTimeout(timer)
    for (const type of ['pointerdown', 'pointerup', 'pointercancel'] as const) window.removeEventListener(type, press, true)
  })
  function onLeave(event: Event): void {
    const control = event.target as Control
    if (!control.form || !controlsOf(control.form).includes(control)) return
    const changed = event.type === 'change'
    if (pressing) window.addEventListener('pointerup', () => setTimeout(() => leave(control, changed)), { once: true })
    else leave(control, changed)
  }
  /**
   * Leaving a field, or choosing: an error about what it no longer holds goes; what cannot be right is
   * said now and not only at the end. One that was only passed through empty is left in peace.
   */
  function leave(control: Control, changed: boolean): void {
    const { name } = control
    if (name in errors && held(control) === refused.get(name)) return
    if (control.validity.valid || (control.validity.valueMissing && !changed && !(name in errors))) forget(name)
    else if (changed || name in errors || held(control) !== initial(control)) refuse(name, validityText(control, t), control)
  }

  return {
    form: {
      novalidate: true,
      onSubmit: (event) => {
        event.preventDefault()
        void start(event.currentTarget as HTMLFormElement)
      },
      onChange: onLeave,
      onFocusout: onLeave,
    },
    submit: () => start(null),
    busy: readonly(busy),
    done: readonly(done),
    error: readonly(error),
    errors: readonly(errors),
    clear,
  }
}

/** The named controls of a form that take part in it, in the order of the page. */
function controlsOf(form: HTMLFormElement): Control[] {
  return ([...form.elements] as Control[]).filter((element) => element.name && element.willValidate && element.type !== 'submit' && element.type !== 'button')
}

function held(control: Control): string {
  return control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio') ? String(control.checked) : control.value
}
function initial(control: Control): string {
  if (control instanceof HTMLSelectElement) return [...control.options].find((option) => option.defaultSelected)?.value ?? ''
  return control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio') ? String(control.defaultChecked) : control.defaultValue
}

/** Why the browser does not take what a control holds, in the application's words. A `pattern` explains itself in the control's `title`. */
export function validityText(control: Control, t: Translate): string {
  const { validity, type } = control
  const { min, max, step, minLength, maxLength } = control as HTMLInputElement
  if (validity.customError) return control.validationMessage
  if (validity.valueMissing) return t(type === 'checkbox' ? 'ui.fieldTick' : type === 'radio' || type.startsWith('select') ? 'ui.fieldChoose' : 'ui.fieldMissing')
  if (validity.badInput) return t(type === 'number' ? 'ui.fieldNumber' : 'ui.fieldDate')
  if (validity.typeMismatch) return t(type === 'url' ? 'ui.fieldUrl' : 'ui.fieldEmail')
  if (validity.tooShort) return t('ui.fieldShort', { n: minLength })
  if (validity.tooLong) return t('ui.fieldLong', { n: maxLength })
  if (validity.rangeUnderflow) return t('ui.fieldMin', { n: min })
  if (validity.rangeOverflow) return t('ui.fieldMax', { n: max })
  if (validity.stepMismatch) return t('ui.fieldStep', { n: step || 1 })
  return control.title || t('ui.fieldPattern')
}

/** The refused fields of a failure (`fields` of livewire's ApiError, or of any error shaped like it). */
function fieldsOf(failure: unknown): Record<string, string> {
  const fields = (failure as { fields?: unknown } | null)?.fields
  if (typeof fields !== 'object' || fields === null) return {}
  return Object.fromEntries(Object.entries(fields).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

/** What servers say about a field, and what we say instead. */
const phrases: readonly [RegExp, string][] = [
  [/^(is )?required|^must not be (empty|blank|null)/i, 'ui.fieldMissing'],
  [/^must be (a valid |an )?e-?mail( address)?$/i, 'ui.fieldEmail'],
  [/^must be one of /i, 'ui.fieldChoose'],
  [/^must be a (finite )?number$/i, 'ui.fieldNumber'],
  [/^must be (?:a number of )?at least (?<n>-?[\d.]+)$/i, 'ui.fieldMin'],
  [/^must be (?:a number of )?at most (?<n>-?[\d.]+)$/i, 'ui.fieldMax'],
  [/^must have at least (?<n>\d+) characters$/i, 'ui.fieldShort'],
  [/^must have at most (?<n>\d+) characters$/i, 'ui.fieldLong'],
  [/^(is |must be )?(already )?(taken|in use|unique)$|already exists$/i, 'ui.fieldTaken'],
]

/** One refused field as a sentence: the server's phrase in our words where we know it, else the phrase as a sentence. */
export function fieldText(raw: string, t: Translate): string {
  for (const [phrase, key] of phrases) {
    const match = phrase.exec(raw.trim())
    if (match) return t(key, { ...match.groups })
  }
  const text = raw.trim()
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`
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
  if (answered && status < 500 && typeof message === 'string' && /^\p{Lu}\S*\s.*[.!?]$/su.test(message)) return message
  const known = typeof code === 'string' ? ofCode[code] : undefined
  if (known) return t(known)
  if (!answered) return t('ui.errorUnknown')
  return t(ofStatus[status] ?? (status < 500 ? 'ui.errorInput' : 'ui.errorServer'))
}

/** Whether the same call may go through a moment later: no answer, a broken server, too many tries. A refusal stays one. */
export function isTemporary(failure: unknown): boolean {
  const status = (failure as { status?: unknown } | null)?.status
  return typeof status !== 'number' || status === 0 || status === 408 || status === 429 || status >= 500
}
